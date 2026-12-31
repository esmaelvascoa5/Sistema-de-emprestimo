'use server'

import { z } from 'zod'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pedidoEmprestimo, propostaEmprestimo } from '@/lib/db/schema'
import { requireCredor } from '@/lib/session'
import { ok, fail, firstIssue, notify, today } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'
import { hasActiveLoanPenalty, hasProlongedDefault } from '@/lib/loan-eligibility'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const proposalSchema = z.object({
  pedidoId: z.coerce.number().int().positive(),
  valorOferecido: z.coerce
    .number({ error: 'Indique um valor válido.' })
    .finite('Valor inválido.')
    .min(1000, 'O valor mínimo é de 1.000 Kz.')
    .max(1_000_000_000, 'O valor máximo é de 1.000.000.000 Kz.'),
  taxaJuros: z.coerce
    .number({ error: 'Indique uma taxa válida.' })
    .min(0, 'A taxa não pode ser negativa.')
    .max(100, 'A taxa máxima é de 100% ao mês.'),
  quantidadeParcelas: z.coerce
    .number({ error: 'Indique o número de prestações.' })
    .int('Número de prestações inválido.')
    .min(1, 'Mínimo de 1 prestação.')
    .max(3, 'Máximo de 3 prestações.'),
  temParcelas: z.preprocess((value) => value === true || value === 1 || value === 'true' || value === '1', z.boolean()).default(true),
  periodicidade: z.enum(['MENSAL', 'QUINZENAL', 'SEMANAL']),
  dataPrimeiraPrestacao: z.string().trim().optional().default(''),
  observacao: z.string().trim().max(500, 'A observação é demasiado longa.').optional().default(''),
})

export async function createProposal(input: z.infer<typeof proposalSchema>): Promise<ActionResult> {
  const me = await requireCredor()
  if (await hasProlongedDefault(me.id)) return fail('Não pode apresentar propostas enquanto existir incumprimento prolongado.')
  const parsed = proposalSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data

  const [pedido] = await db.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, d.pedidoId))
  if (!pedido) return fail('Pedido não encontrado.')
  if (pedido.status !== 'PENDENTE') {
    return fail('Este pedido já não aceita propostas.')
  }
  if (pedido.usuarioSolicitanteId === me.id) return fail('Não pode apresentar proposta ao seu próprio pedido.')
  if (await hasActiveLoanPenalty(pedido.usuarioSolicitanteId)) return fail('O devedor não está elegível para novos empréstimos.')

  const minhas = await db
    .select({ id: propostaEmprestimo.id, status: propostaEmprestimo.status })
    .from(propostaEmprestimo)
    .where(
      and(eq(propostaEmprestimo.pedidoEmprestimoId, pedido.id), eq(propostaEmprestimo.usuarioDadorId, me.id)),
    )
  if (minhas.some((p) => p.status === 'PENDENTE' || p.status === 'EM_ANALISE' || p.status === 'ACEITE')) {
    return fail('Já tem uma proposta ativa para este pedido.')
  }

  if (!d.dataPrimeiraPrestacao) return fail('Indique a data da primeira prestação.')
  let dataPrimeira: string | null = null
  if (d.dataPrimeiraPrestacao) {
    if (!DATE_RE.test(d.dataPrimeiraPrestacao)) return fail('Data da primeira prestação inválida.')
    const date = new Date(`${d.dataPrimeiraPrestacao}T00:00:00.000Z`)
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== d.dataPrimeiraPrestacao) {
      return fail('Data da primeira prestação inválida.')
    }
    if (d.dataPrimeiraPrestacao < today()) {
      return fail('A data da primeira prestação não pode estar no passado.')
    }
    dataPrimeira = d.dataPrimeiraPrestacao
  }

  const prazo = new Date()
  prazo.setDate(prazo.getDate() + 30)

  const row = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, pedido.id)).for('update')
    if (!current || current.status !== 'PENDENTE' || await hasActiveLoanPenalty(current.usuarioSolicitanteId, tx)) return null
    const [existing] = await tx.select({ id: propostaEmprestimo.id }).from(propostaEmprestimo).where(and(
      eq(propostaEmprestimo.pedidoEmprestimoId, pedido.id),
      eq(propostaEmprestimo.usuarioDadorId, me.id),
      // Only one active proposal per creditor and request.
      sql`${propostaEmprestimo.status} in ('PENDENTE', 'EM_ANALISE', 'ACEITE')`,
    )).limit(1)
    if (existing) return null
    const [created] = await tx.insert(propostaEmprestimo)
    .values({
      pedidoEmprestimoId: pedido.id,
      usuarioDadorId: me.id,
      valorOferecido: String(d.valorOferecido),
      taxaJuros: String(d.taxaJuros),
      quantidadeParcelas: d.temParcelas ? d.quantidadeParcelas : 1,
      temParcelas: d.temParcelas,
      dataPrimeiraPrestacao: dataPrimeira,
      dataValidadeFinal: null,
      periodicidade: d.periodicidade,
      status: 'PENDENTE',
      observacao: d.observacao || null,
      dataExpiracao: prazo,
    })
      .$returningId()
    return created
  })
  if (!row) return fail('O pedido já não admite propostas ou já tem uma proposta ativa.')

  await notify(
    db,
    pedido.usuarioSolicitanteId,
    'Nova proposta recebida',
    `${me.name} ${me.sobrenome} apresentou uma proposta para o pedido ${pedido.id}: ${d.valorOferecido.toLocaleString('pt-PT')} Kz em ${d.quantidadeParcelas} ${d.quantidadeParcelas === 1 ? 'prestação' : 'prestações'}, a ${d.taxaJuros.toLocaleString('pt-PT')}% ao mês.`,
  )

  return ok(`Proposta ${row.id} enviada ao requerente.`)
}

const idSchema = z.object({ id: z.coerce.number().int().positive() })

export async function withdrawProposal(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireCredor()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [prop] = await db
    .select()
    .from(propostaEmprestimo)
    .where(and(eq(propostaEmprestimo.id, parsed.data.id), eq(propostaEmprestimo.usuarioDadorId, me.id)))
  if (!prop) return fail('Proposta não encontrada.')
  if (prop.status !== 'PENDENTE') return fail('Apenas propostas pendentes podem ser retiradas.')

  const [pedido] = await db
    .select({ id: pedidoEmprestimo.id, usuarioSolicitanteId: pedidoEmprestimo.usuarioSolicitanteId })
    .from(pedidoEmprestimo)
    .where(eq(pedidoEmprestimo.id, prop.pedidoEmprestimoId))

  await db.transaction(async (tx) => {
    await tx.update(propostaEmprestimo).set({ status: 'RETIRADA' }).where(eq(propostaEmprestimo.id, prop.id))
    if (pedido) {
      await notify(
        tx,
        pedido.usuarioSolicitanteId,
        'Proposta retirada',
        `O credor retirou a proposta que tinha apresentado para o pedido ${pedido.id}.`,
      )
    }
  })

  return ok('Proposta retirada.')
}
