import { sql, type SQL } from 'drizzle-orm'
import { rows } from '@/lib/queries/raw'
import { today } from '@/lib/action-utils'
import type { ReportRole, ReportSource } from './catalog'

export type ReportRow = Record<string, string | number | null>
export type ReportContext = { role: ReportRole; userId: string }
const n = (r: ReportRow, key: string) => Number(r[key] ?? 0) || 0
const s = (r: ReportRow, key: string) => String(r[key] ?? '')
const money = (value: number) => Math.round(value * 100) / 100

function contractScope({ role, userId }: ReportContext): SQL {
  if (role === 'DEVEDOR') return sql`c.usuario_solicitante_id = ${userId}`
  if (role === 'CREDOR') return sql`(c.usuario_dinh_id = ${userId} or exists (
    select 1 from participantes_emprestimo x where x.contrato_emprestimo_id = c.id and x.usuario_credor = ${userId}))`
  return sql`1 = 1`
}

export async function getReportRows(ctx: ReportContext, source: ReportSource): Promise<ReportRow[]> {
  const { role, userId } = ctx
  const scope = contractScope(ctx)
  if (source === 'history') {
    const [contracts, payments] = await Promise.all([getReportRows(ctx, 'contracts'), getReportRows(ctx, 'payments')])
    return [
      ...contracts.map((c) => ({ date: c.date, contract: c.contract, event: 'Contrato', status: c.status, amount: c.capital, balance: c.balance })),
      ...payments.map((p) => ({ date: p.date, contract: p.contract, event: 'Pagamento', status: p.status, amount: p.amount, balance: null })),
    ].sort((a, b) => s(b, 'date').localeCompare(s(a, 'date')))
  }
  if (source === 'movements' && role === 'ADMIN') {
    const [payments, transfers] = await Promise.all([
      getReportRows(ctx, 'payments'),
      rows<ReportRow>(sql`select c.numero_contrato as contract, date_format(t.criado_em, '%Y-%m-%d') as date,
        concat_ws(' ', u.name, u.sobrenome) as party, concat('T-', t.id) as reference,
        'TRANSFERENCIA' as method, t.status, t.valor + 0.0 as amount
        from transferencia t left join pagamento pg on pg.id = t.pagamento_id
        left join contrato_emprestimo c on c.id = t.contrato_id
        left join \`user\` u on u.id = t.usuario_destino where pg.id is null`),
    ])
    return [...payments, ...transfers].sort((a, b) => s(b, 'date').localeCompare(s(a, 'date')))
  }
  if (source === 'users' && role === 'ADMIN') {
    return rows<ReportRow>(sql`select date_format(createdAt, '%Y-%m-%d') as date,
      concat_ws(' ', name, sobrenome) as party, tipo as role, status
      from \`user\` order by createdAt desc`)
  }
  if (source === 'requests' && role !== 'CREDOR') {
    const filter = role === 'DEVEDOR' ? sql`p.usuario_solicitante_id = ${userId}` : sql`1 = 1`
    return rows<ReportRow>(sql`select date_format(p.data_solicitada, '%Y-%m-%d') as date,
      concat_ws(' ', u.name, u.sobrenome) as party, cast(p.id as char) as reference, p.status,
      p.valor_solicitado + 0.0 as requested,
      coalesce((select sum(c.valor_emprestimo) from contrato_emprestimo c where c.pedido_emprestimo_id = p.id), 0) + 0.0 as approved,
      coalesce((select sum(c.valor_emprestimo) from contrato_emprestimo c where c.pedido_emprestimo_id = p.id and c.status <> 'CANCELADO'), 0) + 0.0 as funded
      , coalesce((select sum(c.valor_emprestimo) from contrato_emprestimo c where c.pedido_emprestimo_id = p.id and c.status = 'CONCLUIDO'), 0) + 0.0 as completed
      from pedido_emprestimo p join \`user\` u on u.id = p.usuario_solicitante_id
      where ${filter} order by p.data_solicitada desc, p.id desc`)
  }
  if (source === 'restructuring' && role === 'DEVEDOR') {
    const [restructures, extensions] = await Promise.all([
      rows<ReportRow>(sql`select c.numero_contrato as contract, date_format(r.criado_em, '%Y-%m-%d') as date,
        r.estado as status, r.motivo as reason, r.resposta as response
        from pedido_reestruturacao r join contrato_emprestimo c on c.id = r.contrato_id
        where r.usuario_id = ${userId} order by r.criado_em desc`),
      rows<ReportRow>(sql`select c.numero_contrato as contract, date_format(r.criado_em, '%Y-%m-%d') as date,
        r.estado as status, r.motivo as reason, r.resposta as response, r.data_solicitada as nextDue
        from pedido_extensao_pagamento r join contrato_emprestimo c on c.id = r.contrato_id
        where r.devedor_id = ${userId} order by r.criado_em desc`),
    ])
    return [...restructures, ...extensions].sort((a, b) => s(b, 'date').localeCompare(s(a, 'date')))
  }
  if (source === 'payments') {
    const partyId = role === 'DEVEDOR' ? sql`c.usuario_dinh_id` : sql`c.usuario_solicitante_id`
    const received = role === 'CREDOR'
      ? sql`coalesce((select sum(d.valor_distribuido) from distribuicao_pagamento d
          join participantes_emprestimo pt on pt.id = d.participante_emprestimo_id
          where d.pagamento_id = pg.id and pt.usuario_credor = ${userId} and d.status = 'PAGO'), 0)`
      : sql`case when pg.status = 'CONFIRMADO' then pg.valor else 0 end`
    return rows<ReportRow>(sql`select c.numero_contrato as contract, date_format(pg.data_pagamento, '%Y-%m-%d') as date,
      concat_ws(' ', b.name, b.sobrenome) as party, pg.referencia as reference,
      pg.metodo_pagamento as method, pg.status,
      ${role === 'CREDOR' ? received : sql`pg.valor`} + 0.0 as amount, ${received} + 0.0 as received
      from pagamento pg join contrato_emprestimo c on c.id = pg.contrato_emprestimo_id
      join \`user\` b on b.id = ${partyId}
      where ${scope} order by pg.data_pagamento desc, pg.id desc`)
  }

  const share = role === 'CREDOR'
    ? sql`coalesce((select sum(pt.percentual_participacao) from participantes_emprestimo pt
        where pt.contrato_emprestimo_id = c.id and pt.usuario_credor = ${userId}),
        case when c.usuario_dinh_id = ${userId} then 100 else 0 end) / 100`
    : sql`1`
  const contributed = role === 'CREDOR'
    ? sql`coalesce((select sum(pt.valor_contribuido) from participantes_emprestimo pt
        where pt.contrato_emprestimo_id = c.id and pt.usuario_credor = ${userId}),
        case when c.usuario_dinh_id = ${userId} then c.valor_emprestimo else 0 end)`
    : sql`c.valor_emprestimo`
  const contracts = await rows<ReportRow>(sql`select c.id, c.numero_contrato as contract,
    date_format(c.data_contrato, '%Y-%m-%d') as date, c.status, c.usuario_solicitante_id as borrowerId,
    c.usuario_dinh_id as creditorId, concat_ws(' ', b.name, b.sobrenome) as borrower,
    concat_ws(' ', l.name, l.sobrenome) as creditor, c.valor_emprestimo + 0.0 as principal,
    ${share} + 0.0 as share, ${contributed} + 0.0 as contributed
    from contrato_emprestimo c join \`user\` b on b.id = c.usuario_solicitante_id
    join \`user\` l on l.id = c.usuario_dinh_id where ${scope} order by c.data_contrato desc, c.id desc`)
  const installments = await rows<ReportRow>(sql`select pa.contrato_emprestimo_id as contractId,
    pa.numero_parcelas as number, date_format(pa.data_vencimento, '%Y-%m-%d') as date, pa.status,
    pa.valor_principal + 0.0 as capital, pa.valor_juros + 0.0 as interest,
    pa.valor_multa + 0.0 as fine, pa.valor_pago + 0.0 as paid
    from parcelas_emprestimo pa join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
    where ${scope} order by pa.data_vencimento, pa.numero_parcelas`)
  const distributions = role === 'CREDOR'
    ? await rows<ReportRow>(sql`select pt.contrato_emprestimo_id as contractId, sum(d.valor_distribuido) + 0.0 as received
        from distribuicao_pagamento d join participantes_emprestimo pt on pt.id = d.participante_emprestimo_id
        where pt.usuario_credor = ${userId} and d.status = 'PAGO' group by pt.contrato_emprestimo_id`)
    : []
  const receivedMap = new Map(distributions.map((r) => [n(r, 'contractId'), n(r, 'received')]))
  const byContract = new Map<number, ReportRow[]>()
  for (const p of installments) {
    const id = n(p, 'contractId')
    byContract.set(id, [...(byContract.get(id) ?? []), p])
  }
  const current = today()
  const contractRows: ReportRow[] = []
  const installmentRows: ReportRow[] = []
  for (const c of contracts) {
    const id = n(c, 'id')
    const fraction = n(c, 'share')
    const party = role === 'DEVEDOR' ? s(c, 'creditor') : s(c, 'borrower')
    const parts = byContract.get(id) ?? []
    const total: ReportRow = { contract: c.contract, date: c.date, status: c.status, party,
      borrowerId: c.borrowerId, creditorId: c.creditorId, borrower: c.borrower, creditor: c.creditor,
      capital: money(n(c, 'contributed')), interest: 0, interestPaid: 0, fine: 0, finePaid: 0,
      paid: 0, balance: 0, capitalPaid: 0, capitalBalance: 0, interestBalance: 0, expected: 0, days: 0, nextDue: null }
    for (const p of parts) {
      const capital = n(p, 'capital'), interest = n(p, 'interest'), fine = n(p, 'fine')
      const expected = capital + interest + fine
      const paid = Math.min(expected, Math.max(0, n(p, 'paid')))
      const ratio = expected > 0 ? paid / expected : 0
      const days = Math.max(0, Math.floor((Date.parse(current) - Date.parse(s(p, 'date'))) / 86400000))
      const row: ReportRow = { contract: c.contract, date: p.date, number: p.number, party, status: p.status,
        contractStatus: c.status, capital: money(capital * fraction), interest: money(interest * fraction), fine: money(fine * fraction),
        paid: money(paid * fraction), balance: money(Math.max(0, expected - paid) * fraction),
        interestPaid: money(interest * ratio * fraction), interestBalance: money(interest * (1 - ratio) * fraction),
        finePaid: money(fine * ratio * fraction), days }
      installmentRows.push(row)
      for (const key of ['interest','fine','paid','balance','interestPaid','finePaid'] as const) total[key] = money(n(total, key) + n(row, key))
      total.expected = money(n(total, 'expected') + expected * fraction)
      total.capitalPaid = money(n(total, 'capitalPaid') + capital * ratio * fraction)
      total.capitalBalance = money(n(total, 'capitalBalance') + capital * (1 - ratio) * fraction)
      total.interestBalance = money(n(total, 'interestBalance') + interest * (1 - ratio) * fraction)
      if (n(row, 'balance') > 0) {
        total.days = Math.max(n(total, 'days'), days)
        if (!total.nextDue || s(p, 'date') < s(total, 'nextDue')) total.nextDue = p.date
      }
    }
    total.received = role === 'CREDOR' ? receivedMap.get(id) ?? 0 : n(total, 'paid')
    total.yield = n(total, 'capital') > 0 ? money(n(total, 'interestPaid') / n(total, 'capital') * 100) : 0
    contractRows.push(total)
  }
  if (source === 'charges' && role === 'ADMIN') {
    const penalties = await rows<ReportRow>(sql`select date_format(p.data_inicio, '%Y-%m-%d') as date,
      concat_ws(' ', u.name, u.sobrenome) as party, p.status, p.tipo as chargeType, p.motivo as reason
      from penalizacao p join \`user\` u on u.id = p.usuario_id order by p.data_inicio desc`)
    return [...installmentRows.filter((r) => n(r, 'interest') > 0 || n(r, 'fine') > 0)
      .map((r) => ({ ...r, chargeType: 'Prestação' })), ...penalties]
  }
  if (source === 'installments' || source === 'charges') return installmentRows
  if (source === 'contracts') return contractRows
  if ((source === 'creditors' || source === 'borrowers') && role === 'ADMIN') {
    const creditor = source === 'creditors'
    const people = await rows<ReportRow>(sql`select id, concat_ws(' ', name, sobrenome) as party, status
      from \`user\` where tipo = ${creditor ? 'CREDOR' : 'DEVEDOR'}`)
    const offers = creditor ? await rows<ReportRow>(sql`select usuario_dador_id as id, count(*) + 0 as offers
      from proposta_emprestimo group by usuario_dador_id`) : []
    const contributions = creditor ? await rows<ReportRow>(sql`select pt.usuario_credor as id,
      pt.contrato_emprestimo_id as contractId, pt.valor_contribuido + 0.0 as capital,
      coalesce((select sum(d.valor_distribuido) from distribuicao_pagamento d
        where d.participante_emprestimo_id = pt.id and d.status = 'PAGO'), 0) + 0.0 as received
      from participantes_emprestimo pt`) : []
    return people.map((p) => {
      const matching = contractRows.filter((c) => c[creditor ? 'creditorId' : 'borrowerId'] === p.id)
      const contribution = contributions.filter((v) => v.id === p.id)
      return { ...p, count: creditor ? new Set(contribution.map((v) => v.contractId)).size : matching.length,
        offers: n(offers.find((v) => v.id === p.id) ?? {}, 'offers'),
        capital: creditor ? money(contribution.reduce((a, c) => a + n(c, 'capital'), 0)) : money(matching.reduce((a, c) => a + n(c, 'capital'), 0)),
        received: money(contribution.reduce((a, c) => a + n(c, 'received'), 0)), paid: money(matching.reduce((a, c) => a + n(c, 'paid'), 0)),
        balance: money(matching.reduce((a, c) => a + n(c, 'balance'), 0)), days: matching.reduce((max, c) => Math.max(max, n(c, 'days')), 0) }
    })
  }
  return []
}
