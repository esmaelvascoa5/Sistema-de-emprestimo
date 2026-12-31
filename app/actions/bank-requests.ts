'use server'

import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ensureSchema } from '@/lib/db/ensure'
import { banco, contaBancaria, documento, pedidoContaBancaria, user } from '@/lib/db/schema'
import { requireAdmin, requireUser } from '@/lib/session'
import { fail, firstIssue, notify, notifyAdmins, ok } from '@/lib/action-utils'
import { ibanFromAngolanNba } from '@/lib/angolan-iban'
import { bankCode, generateSimulatedAccount, validSimulatedNba } from '@/lib/simulated-bank-account'

export async function requestBankAccount(input: { bancoId: number }) {
  const me = await requireUser()
  if (me.tipo !== 'DEVEDOR' && me.tipo !== 'CREDOR') return fail('Perfil não permitido.')
  const parsed = z.coerce.number().int().positive().safeParse(input.bancoId)
  if (!parsed.success) return fail('Selecione um banco.')
  const [bank] = await db.select({ id: banco.id, nome: banco.nome }).from(banco).where(and(eq(banco.id, parsed.data), eq(banco.status, 'ATIVO')))
  if (!bank) return fail('Banco indisponível.')
  const [existing] = await db.select({ id: pedidoContaBancaria.id }).from(pedidoContaBancaria)
    .where(and(eq(pedidoContaBancaria.usuarioId, me.id), eq(pedidoContaBancaria.bancoId, bank.id), eq(pedidoContaBancaria.estado, 'PENDENTE')))
  if (existing) return fail('Já existe um pedido pendente para este banco.')
  await db.transaction(async (tx) => {
    await tx.insert(pedidoContaBancaria).values({ usuarioId: me.id, bancoId: bank.id })
    await notifyAdmins(tx, 'Pedido de conta bancária', `${me.name} ${me.sobrenome} solicitou uma conta no ${bank.nome}.`)
  })
  return ok('Pedido enviado à administração.')
}

const completeSchema = z.object({ pedidoId: z.coerce.number().int().positive(), bi: z.string().trim().min(5).max(191), numeroConta: z.string().trim().min(4).max(40), iban: z.string().trim().toUpperCase().regex(/^AO\d{23}$/, 'Indique o IBAN angolano sem espaços.'), express: z.string().trim().max(40).optional().default('') })

class BankRequestConflict extends Error {}

export async function lookupBankRequestHolder(input: { pedidoId: number; bi: string }) {
  await requireAdmin()
  const parsed = completeSchema.pick({ pedidoId: true, bi: true }).safeParse(input)
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }
  const [row] = await db.select({ name: user.name, sobrenome: user.sobrenome, email: user.email, telefone: user.telefone, banco: banco.nome, sigla: banco.sigla })
    .from(pedidoContaBancaria).innerJoin(user, eq(user.id, pedidoContaBancaria.usuarioId))
    .innerJoin(documento, and(eq(documento.usuarioId, user.id), eq(documento.numeroDocumento, parsed.data.bi), inArray(documento.tipoDocumento, ['BILHETE_IDENTIDADE', 'PASSAPORTE'])))
    .innerJoin(banco, eq(banco.id, pedidoContaBancaria.bancoId))
    .where(and(eq(pedidoContaBancaria.id, parsed.data.pedidoId), eq(pedidoContaBancaria.estado, 'PENDENTE'))).limit(1)
  if (!row) return { ok: false as const, error: 'O documento de identificação não corresponde ao titular deste pedido.' }
  return { ok: true as const, holder: row }
}

export async function prepareSimulatedBankAccount(input: { pedidoId: number; bi: string }) {
  const result = await lookupBankRequestHolder(input)
  if (!result.ok) return result
  const code = bankCode(result.holder.banco, result.holder.sigla)
  if (!code) return { ok: false as const, error: 'Este banco ainda não tem código definido para simulação.' }
  return { ok: true as const, holder: result.holder, ...generateSimulatedAccount(code) }
}

export async function completeBankRequest(input: z.infer<typeof completeSchema>) {
  return saveBankRequest(input, true)
}

export async function completeIssuedBankRequest(input: z.infer<typeof completeSchema>) {
  return saveBankRequest(input, false)
}

async function saveBankRequest(input: z.infer<typeof completeSchema>, simulated: boolean) {
  await requireAdmin()
  const parsed = completeSchema.safeParse({ ...input, iban: input.iban.replace(/\s/g, '') })
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  const calculatedIban = ibanFromAngolanNba(d.numeroConta)
  if (!calculatedIban || calculatedIban !== d.iban) return fail('O IBAN deve corresponder ao NBA de 21 dígitos emitido pelo banco.')
  try {
    await ensureSchema()
    const holder = await lookupBankRequestHolder({ pedidoId: d.pedidoId, bi: d.bi })
    if (!holder.ok) return fail(holder.error)
    const code = bankCode(holder.holder.banco, holder.holder.sigla)
    if (!code || !validSimulatedNba(d.numeroConta, code)) return fail('O NBA simulado não corresponde ao banco ou aos dígitos de controlo.')
    await db.transaction(async (tx) => {
      const [request] = await tx.select().from(pedidoContaBancaria).where(eq(pedidoContaBancaria.id, d.pedidoId)).for('update')
      if (!request || request.estado !== 'PENDENTE') throw new BankRequestConflict('Este pedido já foi processado.')
      const [duplicate] = await tx.select({ id: contaBancaria.id }).from(contaBancaria).where(eq(contaBancaria.iban, d.iban))
      if (duplicate) throw new BankRequestConflict('Este IBAN já está registado.')
      const [account] = await tx.insert(contaBancaria).values({
        usuarioId: request.usuarioId, bancoId: request.bancoId, numeroConta: d.numeroConta,
        iban: d.iban, express: d.express || null, tipo: 'CORRENTE',
        status: simulated ? 'SUSPENSA' : 'ATIVA', simulada: simulated,
      }).$returningId()
      await tx.update(pedidoContaBancaria).set({ estado: 'CONCLUIDO', contaId: account.id }).where(eq(pedidoContaBancaria.id, request.id))
      await notify(tx, request.usuarioId, simulated ? 'Conta simulada criada' : 'Conta bancária registada',
        `Banco ${holder.holder.banco}. NBA ${d.numeroConta}. IBAN ${d.iban}. Os dados estão disponíveis no seu perfil.`)
    })
  } catch (error) {
    if (error instanceof BankRequestConflict) return fail(error.message)
    const cause = (error as { cause?: { code?: string }; code?: string } | null)?.cause
    const code = cause?.code ?? (error as { code?: string } | null)?.code
    console.error('Falha ao registar conta simulada', code ?? 'UNKNOWN')
    if (code === 'ER_DUP_ENTRY') return fail('A conta simulada já está registada.')
    if (code === 'ER_NO_REFERENCED_ROW_2') return fail('O banco ou titular deste pedido já não existe.')
    if (code === 'ER_BAD_FIELD_ERROR') return fail('A estrutura da tabela ainda não foi atualizada. Reinicie a aplicação para executar a inicialização.')
    if (code === 'ER_NO_SUCH_TABLE') return fail('Uma tabela necessária ainda não existe. Verifique a inicialização da base de dados.')
    if (code === 'WARN_DATA_TRUNCATED' || code === 'ER_WARN_DATA_OUT_OF_RANGE') return fail('A base de dados recusou um valor da conta. A estrutura foi ajustada na inicialização; consulte o código do servidor se persistir.')
    return fail(`Não foi possível concluir o pedido. Código: ${code ?? 'UNKNOWN'}.`)
  }
  return ok('Conta registada e titular notificado.')
}
