import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { atrasoEmprestimo as a, contratoEmprestimo as c, parcelasEmprestimo as p, user } from '@/lib/db/schema'
import type { AtrasoRow } from '@/components/modules/overdue-module'

const overdueCondition = sql`date(${p.dataVencimento}) < curdate()
  and ${p.status} <> 'PAGA'
  and ${p.valorPrincipal} + ${p.valorJuros} + ${p.valorMulta} > ${p.valorPago}
  and ${c.status} in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')`

export async function countOverdueInstallments() {
  const [row] = await db.select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(p).innerJoin(c, eq(c.id, p.contratoEmprestimoId)).where(overdueCondition)
  return row?.total ?? 0
}

export async function getOverdueInstallments(): Promise<AtrasoRow[]> {
  const installments = await db.select({
    parcela_id: p.id,
    contrato_id: c.id,
    numero_contrato: c.numeroContrato,
    contrato_status: c.status,
    numero_parcelas: p.numeroParcelas,
    data_vencimento: sql<string>`date_format(${p.dataVencimento}, '%Y-%m-%d')`,
    dias_atraso: sql<number>`datediff(curdate(), date(${p.dataVencimento}))`.mapWith(Number),
    principal: p.valorPrincipal,
    juros: p.valorJuros,
    multa: p.valorMulta,
    pago: p.valorPago,
    usuario_id: user.id,
    name: user.name,
    sobrenome: user.sobrenome,
    email: user.email,
    telefone: user.telefone,
  }).from(p)
    .innerJoin(c, eq(c.id, p.contratoEmprestimoId))
    .innerJoin(user, eq(user.id, c.usuarioSolicitanteId))
    .where(overdueCondition)
    .orderBy(p.dataVencimento)

  if (!installments.length) return []
  const records = new Map<number, { id: number; status: string; inicio: string }>()
  for (let i = 0; i < installments.length; i += 500) {
    const ids = installments.slice(i, i + 500).map((item) => item.parcela_id)
    const entries = await db.select({ id: a.id, parcelaId: a.parcelaId, status: a.status, inicio: a.dataInicioAtraso })
      .from(a).where(and(inArray(a.parcelaId, ids), inArray(a.status, ['ABERTO', 'NEGOCIADO'])))
    for (const entry of entries) {
      const previous = records.get(entry.parcelaId)
      if (!previous || entry.id > previous.id) records.set(entry.parcelaId, entry)
    }
  }

  const totals = new Map<number, { value: number; count: number }>()
  for (const item of installments) {
    const total = totals.get(item.contrato_id) ?? { value: 0, count: 0 }
    total.value += Math.max(0, Number(item.principal) + Number(item.juros) + Number(item.multa) - Number(item.pago))
    total.count++
    totals.set(item.contrato_id, total)
  }
  return installments.map((item) => {
    const record = records.get(item.parcela_id)
    const total = totals.get(item.contrato_id)!
    return {
      id: record?.id ?? null,
      parcela_id: item.parcela_id,
      dias_atraso: item.dias_atraso,
      valor_atraso: Math.max(0, Number(item.principal) + Number(item.juros) + Number(item.multa) - Number(item.pago)),
      multa: Number(item.multa),
      status: record?.status ?? 'ABERTO',
      data_inicio_atraso: record?.inicio ?? item.data_vencimento,
      contrato_id: item.contrato_id,
      numero_contrato: item.numero_contrato,
      contrato_status: item.contrato_status,
      numero_parcelas: item.numero_parcelas,
      data_vencimento: item.data_vencimento,
      valor_pago: Number(item.pago),
      usuario_id: item.usuario_id,
      name: item.name,
      sobrenome: item.sobrenome,
      email: item.email,
      telefone: item.telefone,
      total_contrato: total.value,
      atrasos_contrato: total.count,
    }
  })
}
