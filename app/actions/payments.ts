'use server'

import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensurePaymentTables, ensureSchema } from '@/lib/db/ensure'
import { contratoEmprestimo, distribuicaoPagamento, pagamento, participantesEmprestimo, user } from '@/lib/db/schema'
import { requireAdmin, requireCredor } from '@/lib/session'
import { applyPaymentEffects } from '@/lib/payments'
import { ok, fail, firstIssue, notify } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const idSchema = z.object({ id: z.coerce.number().int().positive() })

export async function rejectCreditorPayment(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireCredor()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  try {
    return await db.transaction(async (tx) => {
      const [pg] = await tx.select().from(pagamento).where(eq(pagamento.id, parsed.data.id)).for('update')
      if (!pg || pg.status !== 'PENDENTE') return fail('Este pagamento já foi processado ou não existe.')
      const [contrato] = await tx.select({ credorId: contratoEmprestimo.usuarioDinhId, numero: contratoEmprestimo.numeroContrato })
        .from(contratoEmprestimo).where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
      if (!contrato || contrato.credorId !== me.id) return fail('Este pagamento não pertence ao seu contrato.')
      await tx.update(pagamento).set({ status: 'REJEITADO' }).where(and(eq(pagamento.id, pg.id), eq(pagamento.status, 'PENDENTE')))
      await notify(tx, pg.usuarioSolicitanteId, 'Pagamento não recebido', `O credor não confirmou a receção do pagamento do contrato ${contrato.numero}. Verifique a transferência antes de voltar a registar.`)
      return ok('Pagamento marcado como não recebido.')
    })
  } catch (error) {
    console.error('[pagamentos] Falha ao rejeitar recebimento:', error)
    return fail('Não foi possível atualizar o pagamento. Tente novamente.')
  }
}

export async function confirmCreditorPayment(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireCredor()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  try {
    await ensureSchema()
    await ensurePaymentTables()
  } catch (error) {
    console.error('[pagamentos] Falha ao preparar as tabelas de pagamento:', error)
    return fail('Não foi possível preparar a base de dados de pagamentos. Verifique a ligação ao MySQL e tente novamente.')
  }
  const [pg] = await db.select().from(pagamento).where(eq(pagamento.id, parsed.data.id))
  if (!pg) return fail('Pagamento não encontrado.')
  if (pg.status !== 'PENDENTE') return fail('Este pagamento já foi processado.')

  const [contract] = await db
    .select({ creditorId: contratoEmprestimo.usuarioDinhId })
    .from(contratoEmprestimo)
    .where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
  if (!contract || contract.creditorId !== me.id) {
    return fail('Só o credor responsável pelo destino do pagamento pode confirmar o recebimento.')
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(pagamento).set({ status: 'CONFIRMADO', dataPagamento: new Date() }).where(eq(pagamento.id, pg.id))
      await applyPaymentEffects(tx, pg.id)
    })
  } catch (error) {
    console.error('[pagamentos] Falha ao confirmar recebimento pelo credor:', error)
    return fail('Não foi possível confirmar o pagamento na base de dados. Verifique se a migração de pagamentos foi aplicada e tente novamente.')
  }
  return ok('Recebimento confirmado. A prestação e a distribuição aos credores foram atualizadas.')
}

export async function confirmPayment(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  try {
    await ensureSchema()
    await ensurePaymentTables()
  } catch (error) {
    console.error('[pagamentos] Falha ao preparar as tabelas:', error)
    return fail('Não foi possível preparar as tabelas de pagamento. Verifique a ligação e tente novamente.')
  }

  const [pg] = await db.select().from(pagamento).where(eq(pagamento.id, parsed.data.id))
  if (!pg) return fail('Pagamento não encontrado.')
  if (pg.status !== 'PENDENTE') return fail('Só é possível confirmar pagamentos pendentes.')

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(pagamento)
        .set({ status: 'CONFIRMADO', dataPagamento: new Date() })
        .where(eq(pagamento.id, pg.id))
      await applyPaymentEffects(tx, pg.id)
    })
  } catch (error) {
    console.error('[pagamentos] Falha ao confirmar como administrador:', error)
    return fail('Não foi possível confirmar o pagamento. Nenhuma alteração foi concluída; verifique as tabelas de pagamentos e distribuição.')
  }

  return ok('Pagamento confirmado, parcela atualizada e valores distribuídos.')
}

export async function rejectPayment(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [pg] = await db.select().from(pagamento).where(eq(pagamento.id, parsed.data.id))
  if (!pg) return fail('Pagamento não encontrado.')
  if (pg.status !== 'PENDENTE') return fail('Só é possível rejeitar pagamentos pendentes.')

  await db.transaction(async (tx) => {
    await tx.update(pagamento).set({ status: 'REJEITADO' }).where(eq(pagamento.id, pg.id))
  })

  return ok('Pagamento rejeitado.')
}

export type PaymentDetail = {
  previsto: { credor: string; percentual: number; valor: number }[]
  distribuicoes: { credor: string; valor: number; status: string; data: string }[]
}

export async function getPaymentDetail(pagamentoId: number): Promise<PaymentDetail | null> {
  await requireAdmin()
  const parsed = idSchema.safeParse({ id: pagamentoId })
  if (!parsed.success) return null

  const [pg] = await db.select().from(pagamento).where(eq(pagamento.id, parsed.data.id))
  if (!pg) return null

  const partes = await db
    .select({
      nome: user.name,
      sobrenome: user.sobrenome,
      percentual: participantesEmprestimo.percentualParticipacao,
    })
    .from(participantesEmprestimo)
    .innerJoin(user, eq(user.id, participantesEmprestimo.usuarioCredor))
    .where(eq(participantesEmprestimo.contratoEmprestimoId, pg.contratoEmprestimoId))

  const dists = await db
    .select({
      nome: user.name,
      sobrenome: user.sobrenome,
      valor: distribuicaoPagamento.valorDistribuido,
      status: distribuicaoPagamento.status,
      data: distribuicaoPagamento.dataDistribuicao,
    })
    .from(distribuicaoPagamento)
    .innerJoin(participantesEmprestimo, eq(participantesEmprestimo.id, distribuicaoPagamento.participanteEmprestimoId))
    .innerJoin(user, eq(user.id, participantesEmprestimo.usuarioCredor))
    .where(eq(distribuicaoPagamento.pagamentoId, pg.id))

  return {
    previsto: partes.map((p) => ({
      credor: `${p.nome} ${p.sobrenome}`,
      percentual: Number(p.percentual),
      valor: Math.round(Number(pg.valor) * Number(p.percentual)) / 100,
    })),
    distribuicoes: dists.map((d) => ({
      credor: `${d.nome} ${d.sobrenome}`,
      valor: Number(d.valor),
      status: d.status,
      data: d.data,
    })),
  }
}
