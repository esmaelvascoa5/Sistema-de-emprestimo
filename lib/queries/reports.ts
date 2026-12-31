import { sql } from 'drizzle-orm'
import { rows, firstRow, toNum } from './raw'

export type AgingBucket = { label: string; value: number; count: number }
export type TopParty = {
  name: string
  sobrenome: string
  contratos: number
  em_aberto: number
  contribuido: number
  a_receber: number
}
export type BankOffer = {
  nome: string
  sigla: string | null
  ofertas: number
  aceites: number
  taxa_media: number
  valor_ofertado: number
}

export async function getReportsExtra() {
  const [provincias, agingRow, devedores, credores, bancos] = await Promise.all([
    rows<{ provincia: string; total: number; n: number }>(sql`
      select coalesce(p.nome, 'Sem província') as provincia,
             cast(coalesce(sum(c.valor_emprestimo), 0) as double) as total,
             cast(count(c.id) as unsigned) as n
      from contrato_emprestimo c
      join \`user\` u on u.id = c.usuario_solicitante_id
      left join municipios m on m.id = u.municipio_id
      left join provincias p on p.id = m.provincia_id
      group by p.nome
      order by total desc
    `),
    firstRow<Record<string, unknown>>(sql`
      select
        cast(coalesce(sum(case when dias_atraso <= 15 then valor_atraso + multa end), 0) as double) as b1,
        cast(sum(case when dias_atraso <= 15 then 1 else 0 end) as unsigned) as n1,
        cast(coalesce(sum(case when dias_atraso between 16 and 30 then valor_atraso + multa end), 0) as double) as b2,
        cast(sum(case when dias_atraso between 16 and 30 then 1 else 0 end) as unsigned) as n2,
        cast(coalesce(sum(case when dias_atraso between 31 and 60 then valor_atraso + multa end), 0) as double) as b3,
        cast(sum(case when dias_atraso between 31 and 60 then 1 else 0 end) as unsigned) as n3,
        cast(coalesce(sum(case when dias_atraso > 60 then valor_atraso + multa end), 0) as double) as b4,
        cast(sum(case when dias_atraso > 60 then 1 else 0 end) as unsigned) as n4
      from atraso_emprestimo
      where status = 'ABERTO'
    `),
    rows<TopParty>(sql`
      select u.name, u.sobrenome,
             cast(count(distinct c.id) as unsigned) as contratos,
             cast((select coalesce(sum(pa.valor_principal + pa.valor_juros - pa.valor_pago), 0)
                from parcelas_emprestimo pa
                join contrato_emprestimo c2 on c2.id = pa.contrato_emprestimo_id
               where c2.usuario_solicitante_id = u.id
                 and pa.status in ('PENDENTE', 'VENCIDA', 'PARCIAL')) as double) as em_aberto,
             cast(0 as double) as contribuido, cast(0 as double) as a_receber
      from \`user\` u
      join contrato_emprestimo c on c.usuario_solicitante_id = u.id
      where c.status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO', 'INCOBRAVEL')
      group by u.id, u.name, u.sobrenome
      order by em_aberto desc
      limit 6
    `),
    rows<TopParty>(sql`
      select u.name, u.sobrenome,
             cast(count(distinct p.contrato_emprestimo_id) as unsigned) as contratos,
             cast(0 as double) as em_aberto,
             cast(coalesce(sum(p.valor_contribuido), 0) as double) as contribuido,
             cast(coalesce(sum(p.valor_receber), 0) as double) as a_receber
      from participantes_emprestimo p
      join \`user\` u on u.id = p.usuario_credor
      group by u.id, u.name, u.sobrenome
      order by contribuido desc
      limit 6
    `),
    rows<BankOffer>(sql`
      select b.nome, b.sigla,
             cast(count(be.id) as unsigned) as ofertas,
             cast(sum(case when be.status = 'ACEITE' then 1 else 0 end) as unsigned) as aceites,
             cast(coalesce(avg(be.taxa_juros), 0) as double) as taxa_media,
             cast(coalesce(sum(be.valor_oferecido), 0) as double) as valor_ofertado
      from banco_emprestimo be
      join banco b on b.id = be.banco_id
      group by b.id, b.nome, b.sigla
      order by ofertas desc
      limit 8
    `),
  ])

  const aging: AgingBucket[] = [
    { label: '1 a 15 dias', value: toNum(agingRow?.b1), count: toNum(agingRow?.n1) },
    { label: '16 a 30 dias', value: toNum(agingRow?.b2), count: toNum(agingRow?.n2) },
    { label: '31 a 60 dias', value: toNum(agingRow?.b3), count: toNum(agingRow?.n3) },
    { label: 'Mais de 60 dias', value: toNum(agingRow?.b4), count: toNum(agingRow?.n4) },
  ]

  return {
    provincias: provincias.map((p) => ({ name: p.provincia, value: toNum(p.total), count: toNum(p.n) })),
    aging,
    devedores,
    credores,
    bancos,
  }
}

export type ReportsExtra = Awaited<ReturnType<typeof getReportsExtra>>
