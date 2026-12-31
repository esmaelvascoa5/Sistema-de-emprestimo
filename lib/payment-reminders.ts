import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { contratoEmprestimo, notificacoes, parcelasEmprestimo, politicaMora } from '@/lib/db/schema'
import { notifyAdmins, today } from '@/lib/action-utils'
import { addCalendarDays } from '@/lib/penalty-dates'
import { agreedMoraFee, collectionStage } from '@/lib/collection-rules'

export async function sendScheduledPaymentReminders() {
  const current = today()
  const candidates = await db.select({ id: parcelasEmprestimo.id }).from(parcelasEmprestimo)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(and(
      inArray(parcelasEmprestimo.status, ['PENDENTE', 'PARCIAL', 'VENCIDA']),
      inArray(contratoEmprestimo.status, ['ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO', 'EM_RENEGOCIACAO']),
      sql`date(${parcelasEmprestimo.dataVencimento}) <= ${addCalendarDays(current, 7)}`,
    ))
  let sent = 0
  let failed = 0
  for (const candidate of candidates) {
    try {
      const created = await db.transaction(async (tx) => {
        const [item] = await tx.select({
          p: parcelasEmprestimo, c: contratoEmprestimo, policy: politicaMora,
          due: sql<string>`date_format(${parcelasEmprestimo.dataVencimento}, '%Y-%m-%d')`,
        }).from(parcelasEmprestimo)
          .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
          .leftJoin(politicaMora, eq(politicaMora.contratoId, contratoEmprestimo.id))
          .where(eq(parcelasEmprestimo.id, candidate.id)).for('update')
        if (!item || item.p.status === 'PAGA' || !['ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO', 'EM_RENEGOCIACAO'].includes(item.c.status)) return false
        const days = Math.round((Date.parse(current) - Date.parse(item.due)) / 86400000)
        const stage = collectionStage(days)
        let balance = Math.max(0, Number(item.p.valorPrincipal) + Number(item.p.valorJuros) + Number(item.p.valorMulta) - Number(item.p.valorPago))
        if (!stage || balance <= 0) return false
        const grace = item.policy?.diasTolerancia ?? 3
        const rate = Number(item.policy?.percentualMulta ?? 0)
        let appliedFee = 0
        if (days > grace && item.policy?.referenciaAcordo && rate > 0 && rate <= 2 &&
          !item.p.multaMoraAplicada && Number(item.p.valorMulta) === 0) {
          const fee = agreedMoraFee(Number(item.p.valorPrincipal) + Number(item.p.valorJuros), rate, days, grace)
          await tx.update(parcelasEmprestimo).set({ valorMulta: String(fee), multaMoraAplicada: true })
            .where(eq(parcelasEmprestimo.id, item.p.id))
          balance += fee
          appliedFee = fee
          if (fee > 0) await tx.insert(notificacoes).values({
            usuarioId: item.c.usuarioSolicitanteId, idParcela: item.p.id,
            titulo: 'Multa de mora aplicada',
            mensagem: `Foi aplicada a multa acordada de ${fee.toLocaleString('pt-PT')} Kz à prestação ${item.p.numeroParcelas} do contrato ${item.c.numeroContrato}.`,
          })
        }
        if (days > 0) {
          await tx.update(parcelasEmprestimo).set({ status: Number(item.p.valorPago) > 0 ? 'PARCIAL' : 'VENCIDA' })
            .where(eq(parcelasEmprestimo.id, item.p.id))
          if (item.c.status !== 'EM_RENEGOCIACAO' && item.c.status !== 'EM_INCUMPRIMENTO') {
            await tx.update(contratoEmprestimo).set({ status: days > 30 ? 'EM_INCUMPRIMENTO' : 'EM_ATRASO' })
              .where(eq(contratoEmprestimo.id, item.c.id))
          }
        }
        const title = `Cobrança ${stage} · ${item.due}`
        const [existing] = await tx.select({ id: notificacoes.id }).from(notificacoes)
          .where(and(eq(notificacoes.usuarioId, item.c.usuarioSolicitanteId), eq(notificacoes.idParcela, item.p.id), eq(notificacoes.titulo, title))).limit(1)
        if (existing) return false
        const guidance = days > 30 ? 'O caso foi encaminhado para análise administrativa.' :
          days >= 16 ? 'Pode solicitar renegociação no contrato.' :
          days >= 8 ? 'Contacte o credor para regularizar ou negociar.' :
          days > 0 ? 'Consulte as condições de pagamento do contrato.' : 'Consulte o contrato para preparar o pagamento.'
        await tx.insert(notificacoes).values({
          usuarioId: item.c.usuarioSolicitanteId, idParcela: item.p.id, titulo: title,
          mensagem: `Prestação ${item.p.numeroParcelas} do contrato ${item.c.numeroContrato}, vencimento ${item.due}. Em falta ${balance.toLocaleString('pt-PT')} Kz. ${appliedFee > 0 ? `Multa acordada aplicada: ${appliedFee.toLocaleString('pt-PT')} Kz. ` : ''}${guidance}`,
        })
        if (days > 30) await notifyAdmins(tx, 'Análise de incumprimento',
          `O contrato ${item.c.numeroContrato} tem uma prestação com mais de 30 dias de atraso. Analise antes de qualquer recuperação de crédito.`)
        return true
      })
      if (created) sent++
    } catch {
      failed++
    }
  }
  return { checked: candidates.length, sent, failed }
}
