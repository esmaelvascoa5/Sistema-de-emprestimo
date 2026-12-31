import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { contratoEmprestimo, notificacoes, parcelasEmprestimo } from '@/lib/db/schema'
import { today } from '@/lib/action-utils'

function daysUntil(due: string, current: string) {
  return Math.round((Date.parse(due) - Date.parse(current)) / 86_400_000)
}

function reminderDue(difference: number) {
  return difference === 7 || (difference <= 0 && difference % 7 === 0)
}

export async function sendScheduledPaymentReminders() {
  const current = today()
  const limit = new Date(`${current}T00:00:00.000Z`)
  limit.setUTCDate(limit.getUTCDate() + 7)
  const candidates = await db.select({
    id: parcelasEmprestimo.id,
    due: sql<string>`date_format(${parcelasEmprestimo.dataVencimento}, '%Y-%m-%d')`,
  }).from(parcelasEmprestimo)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(and(
      inArray(parcelasEmprestimo.status, ['PENDENTE', 'PARCIAL', 'VENCIDA']),
      inArray(contratoEmprestimo.status, ['ATIVO', 'EM_ATRASO']),
      sql`date(${parcelasEmprestimo.dataVencimento}) <= ${limit.toISOString().slice(0, 10)}`,
    ))

  let sent = 0
  let failed = 0
  for (const candidate of candidates) {
    if (!reminderDue(daysUntil(candidate.due, current))) continue
    try {
      const created = await db.transaction(async (tx) => {
        const [item] = await tx.select({
          id: parcelasEmprestimo.id, number: parcelasEmprestimo.numeroParcelas,
          status: parcelasEmprestimo.status, principal: parcelasEmprestimo.valorPrincipal,
          interest: parcelasEmprestimo.valorJuros, fine: parcelasEmprestimo.valorMulta, paid: parcelasEmprestimo.valorPago,
          due: sql<string>`date_format(${parcelasEmprestimo.dataVencimento}, '%Y-%m-%d')`,
          contract: contratoEmprestimo.numeroContrato, contractStatus: contratoEmprestimo.status,
          borrower: contratoEmprestimo.usuarioSolicitanteId,
        }).from(parcelasEmprestimo)
          .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
          .where(eq(parcelasEmprestimo.id, candidate.id)).for('update')
        if (!item || item.status === 'PAGA' || !['ATIVO', 'EM_ATRASO'].includes(item.contractStatus) ||
          !reminderDue(daysUntil(item.due, current))) return false
        const amount = Math.max(0, Number(item.principal) + Number(item.interest) + Number(item.fine) - Number(item.paid))
        if (amount <= 0) return false
        const title = `Cobrança automática · ${current}`
        const [existing] = await tx.select({ id: notificacoes.id }).from(notificacoes)
          .where(and(eq(notificacoes.usuarioId, item.borrower), eq(notificacoes.idParcela, item.id), eq(notificacoes.titulo, title))).limit(1)
        if (existing) return false
        await tx.insert(notificacoes).values({
          usuarioId: item.borrower, idParcela: item.id, titulo: title,
          mensagem: `A prestação ${item.number} do contrato ${item.contract} vence em ${item.due}. Valor em falta: ${amount.toLocaleString('pt-PT')} Kz. Consulte o contrato para pagar ou solicitar uma negociação.`,
        })
        return true
      })
      if (created) sent++
    } catch {
      failed++
    }
  }
  return { checked: candidates.length, sent, failed }
}
