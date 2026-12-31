'use server'

import { z } from 'zod'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { atrasoEmprestimo, contratoEmprestimo, notificacoes, parcelasEmprestimo } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { ok, fail, firstIssue, notify, today } from '@/lib/action-utils'
import { ATRASO_STATUS } from '@/lib/status'
import type { ActionResult } from '@/components/action-button'

const statusSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(ATRASO_STATUS as [string, ...string[]]),
})

const reminderSchema = z.object({ parcelaId: z.coerce.number().int().positive() })

export async function manageOverdueInstallment(input: { parcelaId: number; status: string }): Promise<ActionResult> {
  await requireAdmin()
  const parsed = z.object({ parcelaId: z.coerce.number().int().positive(), status: z.enum(['ABERTO', 'NEGOCIADO', 'REGULARIZADO']) }).safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [item] = await db.select({ parcela: parcelasEmprestimo, contrato: contratoEmprestimo })
    .from(parcelasEmprestimo).innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(eq(parcelasEmprestimo.id, parsed.data.parcelaId))
  if (!item) return fail('Prestação não encontrada.')
  const due = item.parcela.dataVencimento.toISOString().slice(0, 10)
  const amount = Math.max(0, Number(item.parcela.valorPrincipal) + Number(item.parcela.valorJuros) + Number(item.parcela.valorMulta) - Number(item.parcela.valorPago))
  if (due >= today() || amount <= 0 || item.parcela.status === 'PAGA') return fail('Esta prestação não tem atraso em aberto.')
  if (parsed.data.status === 'REGULARIZADO') return fail('Confirme o pagamento da prestação para regularizar o atraso.')
  const [existing] = await db.select({ id: atrasoEmprestimo.id }).from(atrasoEmprestimo)
    .where(and(eq(atrasoEmprestimo.parcelaId, item.parcela.id), sql`${atrasoEmprestimo.status} in ('ABERTO', 'NEGOCIADO')`)).limit(1)
  if (existing) return updateOverdueStatus({ id: existing.id, status: parsed.data.status })
  const days = Math.max(1, Math.floor((Date.parse(today()) - Date.parse(due)) / 86400000))
  const [created] = await db.insert(atrasoEmprestimo).values({ contratoEmprestimoId: item.contrato.id, parcelaId: item.parcela.id, dataInicioAtraso: due, diasAtraso: days, valorAtraso: String(amount), multa: item.parcela.valorMulta, status: 'ABERTO' }).$returningId()
  if (item.contrato.status === 'ATIVO') {
    await db.update(contratoEmprestimo).set({ status: 'EM_ATRASO' }).where(eq(contratoEmprestimo.id, item.contrato.id))
  }
  return updateOverdueStatus({ id: created.id, status: parsed.data.status })
}

export async function sendOverdueReminder(input: z.infer<typeof reminderSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = reminderSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [item] = await db
    .select({
      parcela: parcelasEmprestimo,
      contract: contratoEmprestimo,
    })
    .from(parcelasEmprestimo)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(eq(parcelasEmprestimo.id, parsed.data.parcelaId))
  if (!item) return fail('Prestação não encontrada.')
  const vencimento = new Date(item.parcela.dataVencimento).toISOString().slice(0, 10)
  if (vencimento >= today()) return fail('Esta prestação ainda não está vencida.')
  const emFalta = Math.max(0, Number(item.parcela.valorPrincipal) + Number(item.parcela.valorJuros) + Number(item.parcela.valorMulta) - Number(item.parcela.valorPago))
  if (emFalta <= 0 || item.parcela.status === 'PAGA') return fail('Esta prestação já está paga.')

  const title = 'Cobrança de prestação em atraso'
  const [alreadySent] = await db
    .select({ id: notificacoes.id })
    .from(notificacoes)
    .where(and(
      eq(notificacoes.usuarioId, item.contract.usuarioSolicitanteId),
      eq(notificacoes.idParcela, item.parcela.id),
      eq(notificacoes.titulo, title),
      sql`${notificacoes.dataCriacao} >= date_sub(now(), interval 1 day)`,
    ))
    .limit(1)
  if (alreadySent) return fail('Já foi enviada uma cobrança para esta prestação. O devedor recebeu a notificação.')

  await db.insert(notificacoes).values({
    usuarioId: item.contract.usuarioSolicitanteId,
    idParcela: item.parcela.id,
    titulo: title,
    mensagem: `A prestação n.º ${item.parcela.numeroParcelas} do contrato ${item.contract.numeroContrato} está vencida desde ${vencimento}. Valor em falta: ${emFalta.toLocaleString('pt-PT')} Kz. Regularize o pagamento ou contacte a administração.`,
  })
  return ok('Cobrança enviada ao devedor por notificação.')
}

export async function updateOverdueStatus(input: z.infer<typeof statusSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { id, status } = parsed.data

  const [atraso] = await db.select().from(atrasoEmprestimo).where(eq(atrasoEmprestimo.id, id))
  if (!atraso) return fail('Registo de atraso não encontrado.')
  if (atraso.status === status) return ok('O registo já se encontra nesse estado.')
  if (atraso.status === 'REGULARIZADO') return fail('Um atraso regularizado não pode ser reaberto.')

  if (status === 'REGULARIZADO') {
    const [paid] = await db.select({ status: parcelasEmprestimo.status }).from(parcelasEmprestimo).where(eq(parcelasEmprestimo.id, atraso.parcelaId))
    if (paid?.status !== 'PAGA') return fail('Confirme primeiro o pagamento da prestação.')
  }

  const [contrato] = await db
    .select()
    .from(contratoEmprestimo)
    .where(eq(contratoEmprestimo.id, atraso.contratoEmprestimoId))

  await db.transaction(async (tx) => {
    await tx.update(atrasoEmprestimo).set({ status }).where(eq(atrasoEmprestimo.id, id))

    if (status === 'NEGOCIADO' && contrato) {
      await notify(
        tx,
        contrato.usuarioSolicitanteId,
        'Plano de pagamento em negociação',
        `O atraso da parcela n.º ${atraso.parcelaId} do contrato ${contrato.numeroContrato} foi marcado como negociado. A administração entrará em contacto.`,
      )
    }
    if (status === 'REGULARIZADO') {
      const [parcela] = await tx
        .select()
        .from(parcelasEmprestimo)
        .where(eq(parcelasEmprestimo.id, atraso.parcelaId))
      if (parcela) {
        const total = Math.round((Number(parcela.valorPrincipal) + Number(parcela.valorJuros)) * 100) / 100
        await tx
          .update(parcelasEmprestimo)
          .set({ status: 'PAGA', valorMulta: '0', valorPago: String(total) })
          .where(eq(parcelasEmprestimo.id, atraso.parcelaId))
      }
      const restantes = await tx
        .select({ status: parcelasEmprestimo.status })
        .from(parcelasEmprestimo)
        .where(eq(parcelasEmprestimo.contratoEmprestimoId, atraso.contratoEmprestimoId))
      if (contrato && restantes.length > 0) {
        const todasPagas = restantes.every((p) => p.status === 'PAGA')
        const aindaVencidas = restantes.some((p) => p.status === 'VENCIDA')
        if (todasPagas) {
          await tx
            .update(contratoEmprestimo)
            .set({ status: 'CONCLUIDO' })
            .where(eq(contratoEmprestimo.id, contrato.id))
        } else if (!aindaVencidas && contrato.status === 'EM_ATRASO') {
          await tx
            .update(contratoEmprestimo)
            .set({ status: 'ATIVO' })
            .where(eq(contratoEmprestimo.id, contrato.id))
        }
      }
    }
  })

  return ok('Estado do atraso atualizado.')
}
