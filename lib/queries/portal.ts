import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { banco, contaBancaria, pagamento } from '@/lib/db/schema'
import { firstRow, rows, toNum } from './raw'

export type DevedorResumo = {
  pedidos_ativos: number
  valor_pedido_ativo: number
  contratos_ativos: number
  total_em_divida: number
  total_pago: number
  propostas_pendentes: number
  proxima_parcela_data: string | null
  proxima_parcela_valor: number | null
}

export type PedidoPortal = {
  id: number
  valor_solicitado: number
  finalidade: string
  descricao: string | null
  taxa_juros: number
  data_solicitada: string
  data_limite: string | null
  quantidade_parcelas: number
  tem_parcelas: boolean
  status: string
  propostas: number
  propostas_pendentes: number
  numero_contrato: string | null
}

export type PropostaDevedor = {
  id: number
  pedido_emprestimo_id: number
  valor_oferecido: number
  taxa_juros: number
  quantidade_parcelas: number
  periodicidade: string
  data_primeira_prestacao: string | null
  status: string
  observacao: string | null
  data_proposta: string
  finalidade: string
  valor_solicitado: number
  pedido_status: string
  name: string
  sobrenome: string
  email: string
  telefone: string | null
}

export type ContratoPortal = {
  id: number
  numero_contrato: string
  valor_emprestimo: number
  status: string
  data_contrato: string
  data_vencimento: string | null
  taxa_juros: number
  quantidade_parcelas: number
  valor_parcela: number
  contraparte_nome: string
  contraparte_sobrenome: string
  iban_credor: string | null
  express_credor: string | null
  banco_credor: string | null
  contas_credor: { id: number; banco: string; iban: string | null; express: string | null; status: string; simulada: boolean }[]
  ultimo_iban_pagamento: string | null
  ultimo_express_pagamento: string | null
  pagas: number
  vencidas: number
  pago: number
  total_devido: number
  proximo_vencimento: string | null
}

export type ParcelaPortal = {
  id: number
  contrato_emprestimo_id: number
  numero_parcelas: number
  valor_principal: number
  valor_juros: number
  valor_multa: number
  valor_pago: number
  valor_pendente: number
  data_vencimento: string
  status: string
}

export type PagamentoPortal = {
  id: number
  valor: number
  metodo_pagamento: string
  referencia: string | null
  data_pagamento: string
  status: string
  numero_contrato: string
  parcela: number | null
}

export type CredorResumo = {
  oportunidades: number
  propostas_pendentes: number
  contratos_ativos: number
  total_investido: number
  total_a_receber: number
  total_recebido: number
}

export type Oportunidade = {
  id: number
  valor_solicitado: number
  finalidade: string
  descricao: string | null
  taxa_juros: number
  data_solicitada: string
  data_limite: string | null
  quantidade_parcelas: number
  tem_parcelas: boolean
  status: string
  name: string
  sobrenome: string
  municipio: string | null
  provincia: string | null
  propostas_pendentes: number
  minha_proposta_id: number | null
  minha_proposta_status: string | null
  rendimento_mensal: number | null
  despesas_mensais: number | null
}

export type PropostaCredor = {
  id: number
  pedido_emprestimo_id: number
  valor_oferecido: number
  taxa_juros: number
  quantidade_parcelas: number
  periodicidade: string
  data_primeira_prestacao: string | null
  status: string
  observacao: string | null
  data_proposta: string
  finalidade: string
  valor_solicitado: number
  pedido_status: string
  name: string
  sobrenome: string
  municipio: string | null
  provincia: string | null
}

export type Investimento = {
  id: number
  numero_contrato: string
  valor_emprestimo: number
  status: string
  data_contrato: string
  data_vencimento: string | null
  taxa_juros: number
  quantidade_parcelas: number
  valor_parcela: number
  devedor_nome: string
  devedor_sobrenome: string
  meu_contribuido: number
  meu_receber: number
  meu_percentual: number
  minha_participacao: string
  meu_recebido: number
  pagas: number
  n_parcelas: number
  vencidas: number
  proximo_vencimento: string | null
}

export type NotificacaoPortal = {
  id: number
  titulo: string
  mensagem: string
  lida: boolean
  data_criacao: string
}

export async function getUserNotifications(userId: string) {
  return rows<NotificacaoPortal>(sql`
    select id, titulo, mensagem, lida, data_criacao as data_criacao
    from notificacoes
    where usuario_id = ${userId}
    order by data_criacao desc, id desc
    limit 100
  `)
}

export async function getUnreadNotifications(userId: string) {
  const row = await firstRow<{ total: number }>(sql`
    select count(*) + 0 as total from notificacoes where usuario_id = ${userId} and not lida
  `)
  return toNum(row?.total)
}

export async function getDevedorResumo(userId: string): Promise<DevedorResumo> {
  const row = await firstRow<Record<string, unknown>>(sql`
    select
      (select count(*) from pedido_emprestimo where usuario_solicitante_id = ${userId} and status in ('PENDENTE', 'EM_ANALISE')) + 0 as pedidos_ativos,
      (select coalesce(sum(valor_solicitado), 0) from pedido_emprestimo where usuario_solicitante_id = ${userId} and status in ('PENDENTE', 'EM_ANALISE')) + 0.0 as valor_pedido_ativo,
      (select count(*) from contrato_emprestimo where usuario_solicitante_id = ${userId} and status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')) + 0 as contratos_ativos,
      (select coalesce(sum(pa.valor_principal + pa.valor_juros + pa.valor_multa - pa.valor_pago), 0)
         from parcelas_emprestimo pa
         join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
        where c.usuario_solicitante_id = ${userId} and c.status <> 'CANCELADO' and pa.status <> 'PAGA') + 0.0 as total_em_divida,
      (select coalesce(sum(p.valor), 0)
         from pagamento p
         join contrato_emprestimo c on c.id = p.contrato_emprestimo_id
        where c.usuario_solicitante_id = ${userId} and p.status = 'CONFIRMADO') + 0.0 as total_pago,
      (select count(*)
         from proposta_emprestimo pr
         join pedido_emprestimo pe on pe.id = pr.pedido_emprestimo_id
        where pe.usuario_solicitante_id = ${userId} and pr.status = 'PENDENTE') + 0 as propostas_pendentes,
      (select min(pa.data_vencimento)
         from parcelas_emprestimo pa
         join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
        where c.usuario_solicitante_id = ${userId} and pa.status in ('PENDENTE', 'VENCIDA', 'PARCIAL') and c.status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')) as proxima_parcela_data,
      (select (pa.valor_principal + pa.valor_juros + pa.valor_multa - pa.valor_pago) + 0.0
         from parcelas_emprestimo pa
         join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
        where c.usuario_solicitante_id = ${userId} and pa.status in ('PENDENTE', 'VENCIDA', 'PARCIAL') and c.status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')
        order by pa.data_vencimento asc limit 1) as proxima_parcela_valor
  `)

  return {
    pedidos_ativos: toNum(row?.pedidos_ativos),
    valor_pedido_ativo: toNum(row?.valor_pedido_ativo),
    contratos_ativos: toNum(row?.contratos_ativos),
    total_em_divida: toNum(row?.total_em_divida),
    total_pago: toNum(row?.total_pago),
    propostas_pendentes: toNum(row?.propostas_pendentes),
    proxima_parcela_data: (row?.proxima_parcela_data as string | null) ?? null,
    proxima_parcela_valor: row?.proxima_parcela_valor === null || row?.proxima_parcela_valor === undefined ? null : toNum(row.proxima_parcela_valor),
  }
}

export async function getDevedorPedidos(userId: string) {
  return rows<PedidoPortal>(sql`
    select pe.id, pe.valor_solicitado + 0.0 as valor_solicitado, pe.finalidade, pe.descricao,
           pe.taxa_juros + 0.0 as taxa_juros, pe.data_solicitada as data_solicitada,
           pe.data_limite as data_limite, pe.quantidade_parcelas, pe.tem_parcelas, pe.status,
           u.rendimento_mensal + 0.0 as rendimento_mensal, u.despesas_mensais + 0.0 as despesas_mensais,
           (select count(*) from proposta_emprestimo pr where pr.pedido_emprestimo_id = pe.id) + 0 as propostas,
           (select count(*) from proposta_emprestimo pr where pr.pedido_emprestimo_id = pe.id and pr.status = 'PENDENTE') + 0 as propostas_pendentes,
           (select c.numero_contrato from contrato_emprestimo c where c.pedido_emprestimo_id = pe.id limit 1) as numero_contrato
    from pedido_emprestimo pe
    join \`user\` u on u.id = pe.usuario_solicitante_id
    where pe.usuario_solicitante_id = ${userId} and pe.status <> 'CANCELADO'
    order by pe.data_solicitada desc, pe.id desc
  `)
}

export async function getDevedorPropostas(userId: string) {
  return rows<PropostaDevedor>(sql`
    select pr.id, pr.pedido_emprestimo_id, pr.valor_oferecido + 0.0 as valor_oferecido,
           pr.taxa_juros + 0.0 as taxa_juros, pr.quantidade_parcelas, pr.periodicidade,
           pr.data_primeira_prestacao as data_primeira_prestacao, pr.status, pr.observacao,
           pr.data_proposta as data_proposta,
           pe.finalidade, pe.valor_solicitado + 0.0 as valor_solicitado, pe.status as pedido_status,
           u.name, u.sobrenome, u.email, u.telefone
    from proposta_emprestimo pr
    join pedido_emprestimo pe on pe.id = pr.pedido_emprestimo_id
    join \`user\` u on u.id = pr.usuario_dador_id
    where pe.usuario_solicitante_id = ${userId} and pr.status not in ('RECUSADA', 'RETIRADA') and pe.status <> 'CANCELADO'
    order by pr.data_proposta desc, pr.id desc
  `)
}

export async function getDevedorContratos(userId: string) {
  const contratos = await rows<Omit<ContratoPortal, 'iban_credor' | 'express_credor' | 'banco_credor' | 'contas_credor' | 'ultimo_iban_pagamento' | 'ultimo_express_pagamento'> & { credor_id: string }>(sql`
    select c.id, c.numero_contrato, c.valor_emprestimo + 0.0 as valor_emprestimo, c.status,
           c.data_contrato as data_contrato, c.data_vencimento as data_vencimento,
           coalesce(co.taxa_juros, 0) + 0.0 as taxa_juros,
           coalesce(co.quantidade_parcelas, 0) as quantidade_parcelas,
           coalesce(co.valor_parcela, 0) + 0.0 as valor_parcela,
           cred.id as credor_id, cred.name as contraparte_nome, cred.sobrenome as contraparte_sobrenome,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status = 'PAGA') + 0 as pagas,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status = 'VENCIDA') + 0 as vencidas,
           (select coalesce(sum(pa.valor_pago), 0) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id) + 0.0 as pago,
           (select coalesce(sum(pa.valor_principal + pa.valor_juros + pa.valor_multa), 0) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id) + 0.0 as total_devido,
           (select min(pa.data_vencimento) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status in ('PENDENTE', 'VENCIDA', 'PARCIAL')) as proximo_vencimento
    from contrato_emprestimo c
    join \`user\` cred on cred.id = c.usuario_dinh_id
    left join condicoes_emprestimo co on co.id = c.condicao_emprestimo_id
    where c.usuario_solicitante_id = ${userId}
    order by c.data_contrato desc
  `)
  if (!contratos.length) return []

  const credores = [...new Set(contratos.map((contrato) => contrato.credor_id))]
  const ids = contratos.map((contrato) => contrato.id)
  const [contas, pagamentos] = await Promise.all([
    db.select({ id: contaBancaria.id, usuarioId: contaBancaria.usuarioId, iban: contaBancaria.iban, express: contaBancaria.express, banco: banco.nome, status: contaBancaria.status, simulada: contaBancaria.simulada })
      .from(contaBancaria).innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
      .where(inArray(contaBancaria.usuarioId, credores))
      .orderBy(desc(contaBancaria.id)),
    db.select({ contratoId: pagamento.contratoEmprestimoId, iban: pagamento.iban, express: pagamento.express })
      .from(pagamento)
      .where(and(inArray(pagamento.contratoEmprestimoId, ids), inArray(pagamento.metodoPagamento, ['TRANSFERENCIA', 'EXPRESS']), inArray(pagamento.status, ['PENDENTE', 'CONFIRMADO'])))
      .orderBy(desc(pagamento.id)),
  ])
  const contasPorCredor = new Map<string, (typeof contas)[number]>()
  const todasPorCredor = new Map<string, typeof contas>()
  for (const conta of contas) {
    const lista = todasPorCredor.get(conta.usuarioId) ?? []
    lista.push(conta)
    todasPorCredor.set(conta.usuarioId, lista)
    if (conta.status !== 'ATIVA' || conta.simulada) continue
    const atual = contasPorCredor.get(conta.usuarioId)
    if (!atual || (!atual.iban && conta.iban) || (!!atual.iban === !!conta.iban && !atual.express && conta.express)) {
      contasPorCredor.set(conta.usuarioId, conta)
    }
  }
  const pagamentosPorContrato = new Map<number, (typeof pagamentos)[number]>()
  for (const pagamento of pagamentos) {
    if (!pagamentosPorContrato.has(pagamento.contratoId)) pagamentosPorContrato.set(pagamento.contratoId, pagamento)
  }
  return contratos.map(({ credor_id, ...contrato }) => {
    const conta = contasPorCredor.get(credor_id)
    const pagamento = pagamentosPorContrato.get(contrato.id)
    return { ...contrato, contas_credor: (todasPorCredor.get(credor_id) ?? []).map(({ id, banco, iban, express, status, simulada }) => ({ id, banco, iban, express, status, simulada })),
      iban_credor: conta?.iban ?? null, express_credor: conta?.express ?? null,
      banco_credor: conta?.banco ?? null, ultimo_iban_pagamento: pagamento?.iban ?? null,
      ultimo_express_pagamento: pagamento?.express ?? null }
  })
}

export async function getDevedorParcelas(userId: string) {
  return rows<ParcelaPortal>(sql`
    select pa.id, pa.contrato_emprestimo_id, pa.numero_parcelas,
           pa.valor_principal + 0.0 as valor_principal, pa.valor_juros + 0.0 as valor_juros,
           pa.valor_multa + 0.0 as valor_multa, pa.valor_pago + 0.0 as valor_pago,
           (select coalesce(sum(pg.valor), 0) from pagamento pg where pg.parcela_id = pa.id and pg.status = 'PENDENTE') + 0.0 as valor_pendente,
           pa.data_vencimento as data_vencimento, pa.status
    from parcelas_emprestimo pa
    join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
    where c.usuario_solicitante_id = ${userId}
    order by pa.contrato_emprestimo_id desc, pa.numero_parcelas asc
  `)
}

export async function getDevedorPagamentos(userId: string) {
  return rows<PagamentoPortal>(sql`
    select p.id, p.valor + 0.0 as valor, p.metodo_pagamento, p.referencia,
           p.data_pagamento as data_pagamento, p.status,
           c.numero_contrato, pa.numero_parcelas as parcela
    from pagamento p
    join contrato_emprestimo c on c.id = p.contrato_emprestimo_id
    left join parcelas_emprestimo pa on pa.id = p.parcela_id
    where c.usuario_solicitante_id = ${userId}
    order by p.data_pagamento desc, p.id desc
  `)
}

export async function getCredorResumo(userId: string): Promise<CredorResumo> {
  const row = await firstRow<Record<string, unknown>>(sql`
    select
      (select count(*) from pedido_emprestimo pe join \`user\` u on u.id = pe.usuario_solicitante_id where pe.status = 'PENDENTE' and u.status = 'ATIVO') + 0 as oportunidades,
      (select count(*) from proposta_emprestimo where usuario_dador_id = ${userId} and status = 'PENDENTE') + 0 as propostas_pendentes,
      (select count(*)
         from participantes_emprestimo pt
         join contrato_emprestimo c on c.id = pt.contrato_emprestimo_id
        where pt.usuario_credor = ${userId} and c.status in ('ATIVO', 'EM_ATRASO', 'EM_INCUMPRIMENTO')) + 0 as contratos_ativos,
      (select coalesce(sum(valor_contribuido), 0) from participantes_emprestimo where usuario_credor = ${userId}) + 0.0 as total_investido,
      (select coalesce(sum(valor_receber), 0) from participantes_emprestimo where usuario_credor = ${userId}) + 0.0 as total_a_receber,
      ((select coalesce(sum(dp.valor_distribuido), 0)
         from distribuicao_pagamento dp
         join participantes_emprestimo pt on pt.id = dp.participante_emprestimo_id
        where pt.usuario_credor = ${userId} and dp.status = 'PAGO')
      + (select coalesce(sum(pg.valor), 0)
           from pagamento pg
           join contrato_emprestimo c on c.id = pg.contrato_emprestimo_id
          where c.usuario_dinh_id = ${userId}
            and pg.status = 'CONFIRMADO'
            and not exists (select 1 from participantes_emprestimo pt0 where pt0.contrato_emprestimo_id = c.id)
            and not exists (select 1 from distribuicao_pagamento dp0 where dp0.pagamento_id = pg.id))) + 0.0 as total_recebido
  `)

  return {
    oportunidades: toNum(row?.oportunidades),
    propostas_pendentes: toNum(row?.propostas_pendentes),
    contratos_ativos: toNum(row?.contratos_ativos),
    total_investido: toNum(row?.total_investido),
    total_a_receber: toNum(row?.total_a_receber),
    total_recebido: toNum(row?.total_recebido),
  }
}

export async function getCredorOportunidades(userId: string) {
  return rows<Oportunidade>(sql`
    select pe.id, pe.valor_solicitado + 0.0 as valor_solicitado, pe.finalidade, pe.descricao,
           pe.taxa_juros + 0.0 as taxa_juros, pe.data_solicitada as data_solicitada,
           pe.data_limite as data_limite, pe.quantidade_parcelas, pe.tem_parcelas, pe.status,
           u.rendimento_mensal + 0.0 as rendimento_mensal, u.despesas_mensais + 0.0 as despesas_mensais,
           u.name, u.sobrenome, m.nome as municipio, p.nome as provincia,
           (select count(*) from proposta_emprestimo pr where pr.pedido_emprestimo_id = pe.id and pr.status = 'PENDENTE') + 0 as propostas_pendentes,
           (select pr.id
              from proposta_emprestimo pr
             where pr.pedido_emprestimo_id = pe.id and pr.usuario_dador_id = ${userId}
             order by pr.data_proposta desc, pr.id desc
             limit 1) as minha_proposta_id,
           (select pr.status
              from proposta_emprestimo pr
             where pr.pedido_emprestimo_id = pe.id and pr.usuario_dador_id = ${userId}
             order by pr.data_proposta desc, pr.id desc
             limit 1) as minha_proposta_status
    from pedido_emprestimo pe
    join \`user\` u on u.id = pe.usuario_solicitante_id
    left join municipios m on m.id = u.municipio_id
    left join provincias p on p.id = m.provincia_id
    where pe.status = 'PENDENTE' and u.status = 'ATIVO'
    order by pe.data_solicitada desc, pe.id desc
  `)
}

export async function getCredorPropostas(userId: string) {
  return rows<PropostaCredor>(sql`
    select pr.id, pr.pedido_emprestimo_id, pr.valor_oferecido + 0.0 as valor_oferecido,
           pr.taxa_juros + 0.0 as taxa_juros, pr.quantidade_parcelas, pr.periodicidade,
           pr.data_primeira_prestacao as data_primeira_prestacao, pr.status, pr.observacao,
           pr.data_proposta as data_proposta,
           pe.finalidade, pe.valor_solicitado + 0.0 as valor_solicitado, pe.status as pedido_status,
           u.name, u.sobrenome, m.nome as municipio, p.nome as provincia
    from proposta_emprestimo pr
    join pedido_emprestimo pe on pe.id = pr.pedido_emprestimo_id
    join \`user\` u on u.id = pe.usuario_solicitante_id
    left join municipios m on m.id = u.municipio_id
    left join provincias p on p.id = m.provincia_id
    where pr.usuario_dador_id = ${userId}
    order by pr.data_proposta desc, pr.id desc
  `)
}

export async function getCredorContratos(userId: string) {
  return rows<Investimento>(sql`
    select c.id, c.numero_contrato, c.valor_emprestimo + 0.0 as valor_emprestimo, c.status,
           c.data_contrato as data_contrato, c.data_vencimento as data_vencimento,
           coalesce(co.taxa_juros, 0) + 0.0 as taxa_juros,
           coalesce(co.quantidade_parcelas, 0) as quantidade_parcelas,
           coalesce(co.valor_parcela, 0) + 0.0 as valor_parcela,
           sol.name as devedor_nome, sol.sobrenome as devedor_sobrenome,
           mine.valor_contribuido + 0.0 as meu_contribuido,
           mine.valor_receber + 0.0 as meu_receber,
           mine.percentual_participacao + 0.0 as meu_percentual,
           mine.status as minha_participacao,
           (select coalesce(sum(dp.valor_distribuido), 0) from distribuicao_pagamento dp where dp.participante_emprestimo_id = mine.id and dp.status = 'PAGO') + 0.0 as meu_recebido,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status = 'PAGA') + 0 as pagas,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id) + 0 as n_parcelas,
           (select count(*) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status = 'VENCIDA') + 0 as vencidas,
           (select min(pa.data_vencimento) from parcelas_emprestimo pa where pa.contrato_emprestimo_id = c.id and pa.status in ('PENDENTE', 'VENCIDA', 'PARCIAL')) as proximo_vencimento
    from contrato_emprestimo c
    join participantes_emprestimo mine on mine.contrato_emprestimo_id = c.id and mine.usuario_credor = ${userId}
    join \`user\` sol on sol.id = c.usuario_solicitante_id
    left join condicoes_emprestimo co on co.id = c.condicao_emprestimo_id
    order by c.data_contrato desc
  `)
}
