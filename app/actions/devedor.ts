'use server'

import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { banco, contaBancaria, contratoEmprestimo, pedidoEmprestimo, propostaEmprestimo, user } from '@/lib/db/schema'
import { requireDevedor } from '@/lib/session'
import { ok, fail, firstIssue, notify, today } from '@/lib/action-utils'
import { createContractFromProposal } from '@/lib/loan-contract'
import { registerInstallmentPayment } from '@/lib/loan-payment'
import type { ActionResult } from '@/components/action-button'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const idSchema = z.object({ id: z.coerce.number().int().positive() })

const createSchema = z.object({
  valorSolicitado: z.coerce
    .number({ error: 'Indique um montante válido.' })
    .finite('Montante inválido.')
    .min(1000, 'O montante mínimo é de 1.000 Kz.')
    .max(1_000_000_000, 'O montante máximo é de 1.000.000.000 Kz.'),
  finalidade: z.string().trim().min(3, 'Indique a finalidade do empréstimo.').max(120, 'A finalidade é demasiado longa.'),
  descricao: z.string().trim().max(500, 'A descrição é demasiado longa.').optional().default(''),
  taxaJuros: z.coerce
    .number({ error: 'Indique uma taxa válida.' })
    .min(0, 'A taxa não pode ser negativa.')
    .max(100, 'A taxa máxima é de 100% ao mês.'),
  quantidadeParcelas: z.coerce
    .number({ error: 'Indique o número de prestações.' })
    .int('Número de prestações inválido.')
    .min(1, 'Mínimo de 1 prestação.')
    .max(60, 'Máximo de 60 prestações.'),
  dataLimite: z.string().trim().optional().default(''),
})

export async function createLoanRequest(input: z.infer<typeof createSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = createSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data

  let dataLimite: string | null = null
  if (d.dataLimite) {
    if (!DATE_RE.test(d.dataLimite)) return fail('Data-limite inválida.')
    if (d.dataLimite < today()) return fail('A data-limite não pode estar no passado.')
    dataLimite = d.dataLimite
  }

  const [row] = await db
    .insert(pedidoEmprestimo)
    .values({
      usuarioSolicitanteId: me.id,
      valorSolicitado: String(d.valorSolicitado),
      finalidade: d.finalidade,
      descricao: d.descricao || null,
      taxaJuros: String(d.taxaJuros),
      dataSolicitada: today(),
      dataLimite,
      quantidadeParcelas: d.quantidadeParcelas,
      status: 'PENDENTE',
    })
    .$returningId()

  const admins = await db.select({ id: user.id }).from(user).where(eq(user.tipo, 'ADMIN'))
  for (const a of admins) {
    await notify(
      db,
      a.id,
      'Novo pedido de empréstimo',
      `${me.name} ${me.sobrenome} submeteu o pedido #${row.id} no valor de ${d.valorSolicitado.toLocaleString('pt-PT')} Kz.`,
    )
  }
  const credores = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.tipo, 'CREDOR'), eq(user.status, 'ATIVO')))
  for (const credor of credores) {
    await notify(
      db,
      credor.id,
      'Novo pedido de empréstimo',
      `${me.name} ${me.sobrenome} publicou o pedido #${row.id} para ${d.finalidade}, no valor de ${d.valorSolicitado.toLocaleString('pt-PT')} Kz.`,
    )
  }

  return ok(`Pedido #${row.id} submetido. Aguarde propostas de credores.`)
}

export async function cancelOwnLoanRequest(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [pedido] = await db
    .select()
    .from(pedidoEmprestimo)
    .where(and(eq(pedidoEmprestimo.id, parsed.data.id), eq(pedidoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!pedido) return fail('Pedido não encontrado.')
  if (pedido.status !== 'PENDENTE' && pedido.status !== 'EM_ANALISE') {
    return fail('Apenas pedidos em aberto podem ser cancelados.')
  }

  const pendentes = await db
    .select({ id: propostaEmprestimo.id, dador: propostaEmprestimo.usuarioDadorId })
    .from(propostaEmprestimo)
    .where(and(eq(propostaEmprestimo.pedidoEmprestimoId, pedido.id), eq(propostaEmprestimo.status, 'PENDENTE')))

  await db.transaction(async (tx) => {
    await tx.update(pedidoEmprestimo).set({ status: 'CANCELADO' }).where(eq(pedidoEmprestimo.id, pedido.id))
    for (const p of pendentes) {
      await tx.update(propostaEmprestimo).set({ status: 'RECUSADA' }).where(eq(propostaEmprestimo.id, p.id))
      await notify(
        tx,
        p.dador,
        'Pedido cancelado',
        `O pedido #${pedido.id} para o qual apresentou proposta foi cancelado pelo requerente.`,
      )
    }
  })

  return ok('Pedido cancelado.')
}

const responseSchema = z.object({
  id: z.coerce.number().int().positive(),
  decision: z.enum(['ACEITE', 'RECUSADA']),
})

export async function respondToOwnProposal(input: z.infer<typeof responseSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = responseSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [prop] = await db.select().from(propostaEmprestimo).where(eq(propostaEmprestimo.id, parsed.data.id))
  if (!prop) return fail('Proposta não encontrada.')

  const [pedido] = await db.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, prop.pedidoEmprestimoId))
  if (!pedido || pedido.usuarioSolicitanteId !== me.id) return fail('Proposta não encontrada.')
  if (prop.status !== 'PENDENTE') return fail('Esta proposta já não está pendente.')

  if (parsed.data.decision === 'RECUSADA') {
    await db.transaction(async (tx) => {
      await tx.update(propostaEmprestimo).set({ status: 'RECUSADA' }).where(eq(propostaEmprestimo.id, prop.id))
      await notify(
        tx,
        prop.usuarioDadorId,
        'Proposta recusada',
        `A sua proposta para o pedido n.º ${pedido.id} foi recusada pelo requerente.`,
      )
    })
    return ok('Proposta recusada.')
  }

  if (pedido.status !== 'PENDENTE' && pedido.status !== 'EM_ANALISE') {
    return fail('O pedido já não admite novas propostas.')
  }

  const { numeroContrato, valorParcela, n } = await createContractFromProposal(prop, pedido)
  return ok(
    `Contrato ${numeroContrato} criado com ${n} ${n === 1 ? 'parcela' : 'parcelas'} de ${valorParcela.toLocaleString('pt-PT')} Kz.`,
  )
}

const paySchema = z.object({
  contratoId: z.coerce.number().int().positive(),
  parcelaId: z.coerce.number().int().positive(),
  valor: z.coerce.number().positive('O valor do pagamento deve ser superior a zero.'),
  metodo: z.enum(['TRANSFERENCIA', 'MULTICAIXA', 'EXPRESS', 'DINHEIRO', 'CHEQUE']),
  iban: z.string().trim().max(40).optional().default(''),
  express: z.string().trim().max(40).optional().default(''),
  referencia: z.string().trim().max(60).optional().default(''),
})

const ibanLookupSchema = z.object({
  contratoId: z.coerce.number().int().positive(),
  iban: z.string().trim().min(10).max(40),
})

export async function lookupCreditorIban(input: z.infer<typeof ibanLookupSchema>) {
  const me = await requireDevedor()
  const parsed = ibanLookupSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }

  const [contract] = await db
    .select({ creditorId: contratoEmprestimo.usuarioDinhId })
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, parsed.data.contratoId), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contract) return { ok: false as const, error: 'Contrato não encontrado.' }

  const normalizedIban = parsed.data.iban.replaceAll(' ', '').toUpperCase()
  const [account] = await db
    .select({ titular: user.name, sobrenome: user.sobrenome, banco: banco.nome })
    .from(contaBancaria)
    .innerJoin(user, eq(user.id, contaBancaria.usuarioId))
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .where(
      and(
        eq(contaBancaria.usuarioId, contract.creditorId),
        eq(contaBancaria.iban, normalizedIban),
        eq(contaBancaria.status, 'ATIVA'),
        eq(banco.status, 'ATIVO'),
      ),
    )
  if (!account) return { ok: false as const, error: 'IBAN não encontrado numa conta ativa deste credor.' }
  return { ok: true as const, titular: `${account.titular} ${account.sobrenome}`.trim(), banco: account.banco }
}

export async function getCreditorExpressAccounts(input: { contratoId: number }) {
  const me = await requireDevedor()
  const parsed = idSchema.safeParse({ id: input.contratoId })
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }
  const [contract] = await db
    .select({ creditorId: contratoEmprestimo.usuarioDinhId })
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, parsed.data.id), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contract) return { ok: false as const, error: 'Contrato não encontrado.' }

  const accounts = await db
    .select({ id: contaBancaria.id, express: contaBancaria.express, banco: banco.nome })
    .from(contaBancaria)
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .where(and(eq(contaBancaria.usuarioId, contract.creditorId), eq(contaBancaria.status, 'ATIVA'), eq(banco.status, 'ATIVO')))
  return { ok: true as const, accounts: accounts.filter((account) => Boolean(account.express)) }
}

export async function payOwnInstallment(input: z.infer<typeof paySchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = paySchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data

  const [contrato] = await db
    .select()
    .from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.id, data.contratoId), eq(contratoEmprestimo.usuarioSolicitanteId, me.id)))
  if (!contrato) return fail('Contrato não encontrado.')

  let iban = ''
  let bancoNome = ''
  if (data.metodo === 'TRANSFERENCIA') {
    iban = data.iban.replaceAll(' ', '').toUpperCase()
    if (!iban) return fail('Indique o IBAN do credor para confirmar a transferência.')
    const lookup = await lookupCreditorIban({ contratoId: contrato.id, iban })
    if (!lookup.ok) return fail(lookup.error)
    bancoNome = lookup.banco
  }
  const numeroExpress = data.express.replace(/[^+\d]/g, '')
  if (data.metodo === 'EXPRESS') {
    const [recipientAccount] = await db
      .select({ express: contaBancaria.express })
      .from(contaBancaria)
      .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
      .where(and(eq(contaBancaria.usuarioId, contrato.usuarioDinhId), eq(contaBancaria.express, numeroExpress), eq(contaBancaria.status, 'ATIVA'), eq(banco.status, 'ATIVO')))
    if (!recipientAccount) return fail('Selecione um número Express ativo registado pelo credor deste contrato.')
  }

  try {
    return await registerInstallmentPayment({
      contrato,
      parcelaId: data.parcelaId,
      valor: data.valor,
      metodo: data.metodo,
      iban: iban || null,
      bancoNome: bancoNome || null,
      express: data.metodo === 'EXPRESS' ? numeroExpress : null,
      referencia: data.referencia || `DEV-${Date.now()}`,
    })
  } catch (error) {
    console.error('[devedor] Falha ao registar pagamento:', error)
    return fail('Não foi possível registar o pagamento. Verifique a base de dados e tente novamente.')
  }
}
