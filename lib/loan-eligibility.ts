import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { penalizacao, user } from '@/lib/db/schema'
import { today } from '@/lib/action-utils'

export async function hasActiveLoanPenalty(userId: string) {
  const [account] = await db.select({ status: user.status }).from(user).where(eq(user.id, userId)).limit(1)
  if (!account || account.status !== 'ATIVO') return true
  const currentDate = today()
  const [penalty] = await db.select({ id: penalizacao.id }).from(penalizacao).where(and(
    eq(penalizacao.usuarioId, userId),
    eq(penalizacao.status, 'ATIVA'),
    sql`${penalizacao.dataInicio} <= ${currentDate}`,
    sql`(${penalizacao.dataFim} is null or ${penalizacao.dataFim} >= ${currentDate})`,
    sql`(${penalizacao.dataFim} is not null or ${penalizacao.tipo} in ('ADVERTENCIA', 'SUSPENSAO', 'BLOQUEIO_TEMPORARIO'))`,
  )).limit(1)
  return Boolean(penalty)
}
