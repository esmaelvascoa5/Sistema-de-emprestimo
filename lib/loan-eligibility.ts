import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { contratoEmprestimo, parcelasEmprestimo, penalizacao, user } from '@/lib/db/schema'
import { addCalendarDays } from '@/lib/penalty-dates'
import { today } from '@/lib/action-utils'
import type { Tx } from '@/lib/action-utils'

export async function hasProlongedDefault(userId: string, client: typeof db | Tx = db) {
  const [defaulted] = await client.select({ id: contratoEmprestimo.id }).from(contratoEmprestimo)
    .where(and(eq(contratoEmprestimo.usuarioSolicitanteId, userId), eq(contratoEmprestimo.status, 'EM_INCUMPRIMENTO'))).limit(1)
  if (defaulted) return true
  const currentDate = today()
  const [prolonged] = await client.select({ id: parcelasEmprestimo.id }).from(parcelasEmprestimo)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(and(
      eq(contratoEmprestimo.usuarioSolicitanteId, userId),
      sql`${contratoEmprestimo.status} in ('ATIVO', 'EM_ATRASO', 'EM_RENEGOCIACAO', 'EM_INCUMPRIMENTO')`,
      sql`date(${parcelasEmprestimo.dataVencimento}) < ${addCalendarDays(currentDate, -30)}`,
      sql`${parcelasEmprestimo.valorPrincipal} + ${parcelasEmprestimo.valorJuros} + ${parcelasEmprestimo.valorMulta} > ${parcelasEmprestimo.valorPago}`,
    )).limit(1)
  return Boolean(prolonged)
}

export async function hasActiveLoanPenalty(userId: string, client: typeof db | Tx = db) {
  const [account] = await client.select({ status: user.status }).from(user).where(eq(user.id, userId)).limit(1)
  if (!account || account.status !== 'ATIVO') return true
  if (await hasProlongedDefault(userId, client)) return true
  const currentDate = today()
  const [penalty] = await client.select({ id: penalizacao.id }).from(penalizacao).where(and(
    eq(penalizacao.usuarioId, userId),
    eq(penalizacao.status, 'ATIVA'),
    sql`${penalizacao.dataInicio} <= ${currentDate}`,
    sql`(${penalizacao.dataFim} is null or ${penalizacao.dataFim} >= ${currentDate})`,
    sql`(${penalizacao.dataFim} is not null or ${penalizacao.tipo} in ('ADVERTENCIA', 'SUSPENSAO', 'BLOQUEIO_TEMPORARIO'))`,
  )).limit(1)
  return Boolean(penalty)
}
