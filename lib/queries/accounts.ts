import { sql } from 'drizzle-orm'
import type { ContaResumo } from '@/lib/bank'
import { firstRow } from './raw'

export async function getPrimaryAccount(userId: string) {
  return firstRow<ContaResumo>(sql`
    select cb.id, cb.iban, cb.express, cb.numero_conta, cb.banco_id, b.nome as banco_nome
    from conta_bancaria cb
    join banco b on b.id = cb.banco_id
    where cb.usuario_id = ${userId} and cb.status = 'ATIVA'
    order by cb.id desc
    limit 1
  `)
}
