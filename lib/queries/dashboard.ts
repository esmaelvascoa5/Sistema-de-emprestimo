import { sql } from 'drizzle-orm'
import { rows, firstRow, toNum } from './raw'

const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export type MonthlyPoint = {
  key: string
  label: string
  desembolsado: number
  recebido: number
}

export type DistributionDatum = {
  status: string
  total: number
  count: number
}

export type NamedValue = { name: string; value: number; count: number }
export type OverdueRow = {
  id: number
  dias_atraso: number
  valor_atraso: number
  multa: number
  numero_contrato: string
  name: string
  sobrenome: string
  numero_parcelas: number
}
export type DueSoonRow = {
  id: number
  numero_parcelas: number
  data_vencimento: string
  total: number
  numero_contrato: string
  contrato_id: number
  name: string
  sobrenome: string
}
export type RecentRequestRow = {
  id: number
  valor_solicitado: number
  finalidade: string
  status: string
  data_solicitada: string
  quantidade_parcelas: number
  taxa_juros: number
  name: string
  sobrenome: string
}

export async function getDashboardData() {
  const [totais, desembolsoMes, recebidoMes, estados, provincias, finalidades, atrasos, vencimentos, pedidos] =
    await Promise.all([
      firstRow<Record<string, unknown>>(sql`
        select
          (select cast(coalesce(sum(valor_emprestimo), 0) as double) from contrato_emprestimo where status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')) as em_circulacao,
          (select cast(count(*) as unsigned) from contrato_emprestimo where status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')) as contratos_ativos,
          (select cast(coalesce(sum(valor), 0) as double) from pagamento where status = 'CONFIRMADO') as reembolsado,
          (select cast(coalesce(sum(valor_juros), 0) as double) from parcelas_emprestimo where status = 'PAGA') as juros_ganhos,
          (select cast(coalesce(sum(valor_principal + valor_juros - valor_pago), 0) as double) from parcelas_emprestimo where status = 'VENCIDA') as em_atraso,
          (select cast(count(*) as unsigned) from parcelas_emprestimo where status = 'VENCIDA') as parcelas_vencidas,
          (select cast(count(*) as unsigned) from parcelas_emprestimo where status = 'PAGA') as parcelas_pagas,
          (select cast(coalesce(sum(valor_principal + valor_juros - valor_pago), 0) as double) from parcelas_emprestimo where status in ('PENDENTE', 'VENCIDA', 'PARCIAL')) as em_aberto,
          (select cast(count(*) as unsigned) from pedido_emprestimo where status in ('PENDENTE', 'EM_ANALISE')) as pedidos_pendentes,
          (select cast(coalesce(sum(valor_solicitado), 0) as double) from pedido_emprestimo where status in ('PENDENTE', 'EM_ANALISE')) as pedidos_pendentes_valor,
          (select cast(count(*) as unsigned) from pagamento where status = 'PENDENTE') as pagamentos_pendentes,
          (select cast(coalesce(sum(valor), 0) as double) from pagamento where status = 'PENDENTE') as pagamentos_pendentes_valor,
          (select cast(count(*) as unsigned) from \`user\` where tipo <> 'ADMIN' and status = 'ATIVO') as utilizadores_ativos,
          (select cast(count(*) as unsigned) from \`user\` where tipo <> 'ADMIN' and \`createdAt\` >= now() - interval 30 day) as novos_30d,
          (select cast(count(*) as unsigned) from \`user\` where tipo <> 'ADMIN' and \`createdAt\` >= now() - interval 60 day and \`createdAt\` < now() - interval 30 day) as novos_30d_anterior,
          (select cast(coalesce(sum(valor_emprestimo), 0) as double) from contrato_emprestimo where data_contrato >= cast(date_format(now(), '%Y-%m-01') as datetime)) as desembolsado_mes,
          (select cast(coalesce(sum(valor_emprestimo), 0) as double) from contrato_emprestimo where data_contrato >= date_sub(cast(date_format(now(), '%Y-%m-01') as datetime), interval 1 month) and data_contrato < cast(date_format(now(), '%Y-%m-01') as datetime)) as desembolsado_mes_anterior,
          (select cast(count(*) as unsigned) from contrato_emprestimo) as contratos_total,
          (select cast(coalesce(sum(valor_emprestimo), 0) as double) from contrato_emprestimo) as capital_historico
      `),
      rows<{ mes: string; total: number }>(sql`
        select date_format(data_contrato, '%Y-%m') as mes, cast(sum(valor_emprestimo) as double) as total
        from contrato_emprestimo
        where data_contrato >= date_sub(cast(date_format(now(), '%Y-%m-01') as datetime), interval 11 month)
        group by 1
      `),
      rows<{ mes: string; total: number }>(sql`
        select date_format(data_pagamento, '%Y-%m') as mes, cast(sum(valor) as double) as total
        from pagamento
        where status = 'CONFIRMADO' and data_pagamento >= date_sub(cast(date_format(now(), '%Y-%m-01') as datetime), interval 11 month)
        group by 1
      `),
      rows<{ status: string; total: number; n: number }>(sql`
        select status, cast(coalesce(sum(valor_emprestimo), 0) as double) as total, cast(count(*) as unsigned) as n
        from contrato_emprestimo
        group by 1
        order by total desc
      `),
      rows<{ provincia: string; total: number; n: number }>(sql`
        select p.nome as provincia, cast(coalesce(sum(c.valor_emprestimo), 0) as double) as total, cast(count(c.id) as unsigned) as n
        from contrato_emprestimo c
        join \`user\` u on u.id = c.usuario_solicitante_id
        left join municipios m on m.id = u.municipio_id
        left join provincias p on p.id = m.provincia_id
        group by p.nome
        order by total desc
        limit 6
      `),
      rows<{ finalidade: string; total: number; n: number }>(sql`
        select finalidade, cast(coalesce(sum(valor_solicitado), 0) as double) as total, cast(count(*) as unsigned) as n
        from pedido_emprestimo
        group by 1
        order by total desc
        limit 6
      `),
      rows<OverdueRow>(sql`
        select a.id, a.dias_atraso, cast(a.valor_atraso as double) as valor_atraso, cast(a.multa as double) as multa,
               c.numero_contrato, u.name, u.sobrenome, pa.numero_parcelas
        from atraso_emprestimo a
        join contrato_emprestimo c on c.id = a.contrato_emprestimo_id
        join \`user\` u on u.id = c.usuario_solicitante_id
        join parcelas_emprestimo pa on pa.id = a.parcela_id
        where a.status = 'ABERTO'
        order by a.dias_atraso desc
        limit 5
      `),
      rows<DueSoonRow>(sql`
        select pa.id, pa.numero_parcelas, pa.data_vencimento,
               cast(pa.valor_principal + pa.valor_juros as double) as total,
               c.numero_contrato, c.id as contrato_id, u.name, u.sobrenome
        from parcelas_emprestimo pa
        join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
        join \`user\` u on u.id = c.usuario_solicitante_id
        where pa.status = 'PENDENTE'
          and c.status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')
          and date(pa.data_vencimento) between current_date and date_add(current_date, interval 14 day)
        order by pa.data_vencimento asc
        limit 6
      `),
      rows<RecentRequestRow>(sql`
        select p.id, cast(p.valor_solicitado as double) as valor_solicitado, p.finalidade, p.status,
               p.data_solicitada, p.quantidade_parcelas, cast(p.taxa_juros as double) as taxa_juros,
               u.name, u.sobrenome
        from pedido_emprestimo p
        join \`user\` u on u.id = p.usuario_solicitante_id
        order by p.data_solicitada desc, p.id desc
        limit 6
      `),
    ])

  // Build the 12-month series (oldest → newest)
  const desMap = new Map(desembolsoMes.map((r) => [r.mes, toNum(r.total)]))
  const recMap = new Map(recebidoMes.map((r) => [r.mes, toNum(r.total)]))
  const mensal: MonthlyPoint[] = []
  const cursor = new Date()
  cursor.setDate(1)
  cursor.setMonth(cursor.getMonth() - 11)
  for (let i = 0; i < 12; i++) {
    const y = cursor.getFullYear()
    const m = cursor.getMonth()
    const key = `${y}-${String(m + 1).padStart(2, '0')}`
    mensal.push({
      key,
      label: `${MONTH_SHORT[m]}/${String(y).slice(2)}`,
      desembolsado: desMap.get(key) ?? 0,
      recebido: recMap.get(key) ?? 0,
    })
    cursor.setMonth(m + 1)
  }

  const parcelasVencidas = toNum(totais?.parcelas_vencidas)
  const parcelasPagas = toNum(totais?.parcelas_pagas)
  const taxaCumprimento = parcelasVencidas + parcelasPagas === 0 ? 0 : (parcelasPagas / (parcelasVencidas + parcelasPagas)) * 100

  return {
    kpis: {
      emCirculacao: toNum(totais?.em_circulacao),
      contratosAtivos: toNum(totais?.contratos_ativos),
      reembolsado: toNum(totais?.reembolsado),
      jurosGanhos: toNum(totais?.juros_ganhos),
      emAtraso: toNum(totais?.em_atraso),
      parcelasVencidas,
      parcelasPagas,
      emAberto: toNum(totais?.em_aberto),
      pedidosPendentes: toNum(totais?.pedidos_pendentes),
      pedidosPendentesValor: toNum(totais?.pedidos_pendentes_valor),
      pagamentosPendentes: toNum(totais?.pagamentos_pendentes),
      pagamentosPendentesValor: toNum(totais?.pagamentos_pendentes_valor),
      utilizadoresAtivos: toNum(totais?.utilizadores_ativos),
      novos30d: toNum(totais?.novos_30d),
      novos30dAnterior: toNum(totais?.novos_30d_anterior),
      desembolsadoMes: toNum(totais?.desembolsado_mes),
      desembolsadoMesAnterior: toNum(totais?.desembolsado_mes_anterior),
      contratosTotal: toNum(totais?.contratos_total),
      capitalHistorico: toNum(totais?.capital_historico),
      taxaCumprimento,
    },
    mensal,
    estados: estados.map<DistributionDatum>((e) => ({
      status: e.status,
      total: toNum(e.total),
      count: toNum(e.n),
    })),
    provincias: provincias.map<NamedValue>((p) => ({
      name: p.provincia ?? 'Sem província',
      value: toNum(p.total),
      count: toNum(p.n),
    })),
    finalidades: finalidades.map<NamedValue>((f) => ({
      name: f.finalidade,
      value: toNum(f.total),
      count: toNum(f.n),
    })),
    atrasos,
    vencimentos,
    pedidos,
  }
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>
