import { and, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { atrasoEmprestimo as a, contratoEmprestimo as c, parcelasEmprestimo as p, user } from '@/lib/db/schema'
import type { AtrasoRow } from '@/components/modules/overdue-module'

const overdueCondition = sql`date(${p.dataVencimento}) < curdate()
  and ${p.status} <> 'PAGA'
  and ${p.valorPrincipal} + ${p.valorJuros} + ${p.valorMulta} > ${p.valorPago}
  and ${c.status} in ('ATIVO', 'EM_ATRASO')`

export async function countOverdueInstallments() {
  const [row] = await db.select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(p).innerJoin(c, eq(c.id, p.contratoEmprestimoId)).where(overdueCondition)
  return row?.total ?? 0
}

export async function getOverdueInstallments(): Promise<AtrasoRow[]> {
  const days = sql<number>`coalesce(${a.diasAtraso}, datediff(curdate(), date(${p.dataVencimento})))`.mapWith(Number)
  return db.select({
    id: a.id,
    parcela_id: p.id,
    dias_atraso: days,
    valor_atraso: sql<number>`greatest(${p.valorPrincipal} + ${p.valorJuros} + ${p.valorMulta} - ${p.valorPago}, 0)`.mapWith(Number),
    multa: sql<number>`coalesce(${a.multa}, 0)`.mapWith(Number),
    status: sql<string>`coalesce(${a.status}, 'ABERTO')`,
    data_inicio_atraso: sql<string>`coalesce(${a.dataInicioAtraso}, date_format(${p.dataVencimento}, '%Y-%m-%d'))`,
    contrato_id: c.id,
    numero_contrato: c.numeroContrato,
    contrato_status: c.status,
    numero_parcelas: p.numeroParcelas,
    data_vencimento: sql<string>`date_format(${p.dataVencimento}, '%Y-%m-%d')`,
    valor_pago: sql<number>`${p.valorPago}`.mapWith(Number),
    usuario_id: user.id,
    name: user.name,
    sobrenome: user.sobrenome,
    email: user.email,
    telefone: user.telefone,
    total_contrato: sql<number>`(select coalesce(sum(greatest(p2.valor_principal + p2.valor_juros + p2.valor_multa - p2.valor_pago, 0)), 0)
      from parcelas_emprestimo p2 where p2.contrato_emprestimo_id = ${c.id}
      and date(p2.data_vencimento) < curdate() and p2.status <> 'PAGA')`.mapWith(Number),
    atrasos_contrato: sql<number>`(select count(*) from parcelas_emprestimo p2 where p2.contrato_emprestimo_id = ${c.id}
      and date(p2.data_vencimento) < curdate() and p2.status <> 'PAGA')`.mapWith(Number),
  }).from(p)
    .innerJoin(c, eq(c.id, p.contratoEmprestimoId))
    .leftJoin(a, sql`${a.id} = (select max(a2.id) from atraso_emprestimo a2 where a2.parcela_id = ${p.id} and a2.status in ('ABERTO', 'NEGOCIADO'))`)
    .innerJoin(user, eq(user.id, c.usuarioSolicitanteId))
    .where(and(overdueCondition))
    .orderBy(sql`coalesce(${a.diasAtraso}, datediff(curdate(), date(${p.dataVencimento}))) desc`)
}
