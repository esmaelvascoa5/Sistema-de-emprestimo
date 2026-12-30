import { randomUUID } from 'node:crypto'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  condicoesEmprestimo,
  contratoEmprestimo,
  participantesEmprestimo,
  parcelasEmprestimo,
  pedidoEmprestimo,
  propostaEmprestimo,
} from '@/lib/db/schema'
import { addMonths } from '@/lib/payments'
import { notify, notifyAdmins } from '@/lib/action-utils'

const round2 = (n: number) => Math.round(n * 100) / 100

export class ProposalAlreadyResolvedError extends Error {}

type Proposta = typeof propostaEmprestimo.$inferSelect
type Pedido = typeof pedidoEmprestimo.$inferSelect

export async function createContractFromProposal(prop: Proposta, pedido: Pedido) {
  const n = prop.quantidadeParcelas
  if (n < 1 || n > 3) throw new Error('Um contrato não pode ter mais de 3 prestações.')
  const taxa = Number(prop.taxaJuros)
  const valor = Number(prop.valorOferecido)
  const totalJuros = round2(valor * (taxa / 100) * n)
  const totalDevido = round2(valor + totalJuros)
  const principalParc = round2(valor / n)
  const jurosParc = round2(totalJuros / n)
  const valorParcela = round2(totalDevido / n)

  const inicio = prop.dataPrimeiraPrestacao ? new Date(prop.dataPrimeiraPrestacao) : addMonths(new Date(), 1)
  const vencimentoFinal = addMonths(inicio, n - 1)
  const ano = new Date().getFullYear()
  const numeroContrato = `KX-${ano}-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`

  let contratoId = 0
  await db.transaction(async (tx) => {
    // Conditional claims: only one concurrent acceptance can move the proposal
    // and the request out of their pending states, so a contract is created once.
    const [proposalClaim] = await tx
      .update(propostaEmprestimo)
      .set({ status: 'ACEITE' })
      .where(and(eq(propostaEmprestimo.id, prop.id), eq(propostaEmprestimo.status, 'PENDENTE')))
    if (proposalClaim.affectedRows === 0) {
      throw new ProposalAlreadyResolvedError('Esta proposta já não está pendente.')
    }

    const [requestClaim] = await tx
      .update(pedidoEmprestimo)
      .set({ status: 'APROVADO' })
      .where(
        and(
          eq(pedidoEmprestimo.id, pedido.id),
          inArray(pedidoEmprestimo.status, ['PENDENTE', 'EM_ANALISE']),
        ),
      )
    if (requestClaim.affectedRows === 0) {
      throw new ProposalAlreadyResolvedError('O pedido já não admite novas propostas.')
    }

    const [cond] = await tx
      .insert(condicoesEmprestimo)
      .values({
        pedidoEmprestimoId: pedido.id,
        valorPrincipal: String(valor),
        taxaJuros: String(taxa),
        tipoJuros: 'SIMPLES',
        quantidadeParcelas: n,
        periodicidade: prop.periodicidade || 'MENSAL',
        valorParcela: String(valorParcela),
        dataInicio: inicio.toISOString().slice(0, 10),
        dataVencimento: vencimentoFinal.toISOString().slice(0, 10),
        multaAtraso: String(round2(valor * 0.02)),
        taxaAtraso: '0.5',
        metodoPagamento: 'TRANSFERENCIA',
      })
      .$returningId()

    const [contrato] = await tx
      .insert(contratoEmprestimo)
      .values({
        numeroContrato,
        pedidoEmprestimoId: pedido.id,
        usuarioSolicitanteId: pedido.usuarioSolicitanteId,
        usuarioDinhId: prop.usuarioDadorId,
        bancoId: null,
        condicaoEmprestimoId: cond.id,
        valorEmprestimo: String(valor),
        dataContrato: new Date(),
        dataVencimento: vencimentoFinal,
        status: 'ATIVO',
      })
      .$returningId()
    contratoId = contrato.id

    await tx.insert(participantesEmprestimo).values({
      contratoEmprestimoId: contrato.id,
      usuarioCredor: prop.usuarioDadorId,
      valorContribuido: String(valor),
      valorReceber: String(totalDevido),
      percentualParticipacao: '100',
      status: 'ATIVO',
    })

    await tx.insert(parcelasEmprestimo).values(
      Array.from({ length: n }, (_, i) => ({
        contratoEmprestimoId: contrato.id,
        numeroParcelas: i + 1,
        valorPrincipal: String(principalParc),
        valorJuros: String(jurosParc),
        valorMulta: '0',
        valorPago: '0',
        dataVencimento: addMonths(inicio, i),
        status: 'PENDENTE',
      })),
    )

    const outras = await tx
      .select({ id: propostaEmprestimo.id, dador: propostaEmprestimo.usuarioDadorId })
      .from(propostaEmprestimo)
      .where(eq(propostaEmprestimo.pedidoEmprestimoId, pedido.id))
    for (const outra of outras) {
      if (outra.id !== prop.id && outra.dador !== prop.usuarioDadorId) {
        await tx
          .update(propostaEmprestimo)
          .set({ status: 'RECUSADA' })
          .where(eq(propostaEmprestimo.id, outra.id))
      }
    }

    await notify(
      tx,
      pedido.usuarioSolicitanteId,
      'Proposta aceite — contrato criado',
      `O contrato ${numeroContrato} foi criado no valor de ${valor.toLocaleString('pt-PT')} Kz, em ${n} ${n === 1 ? 'prestação' : 'prestações'} de ${valorParcela.toLocaleString('pt-PT')} Kz.`,
    )
    await notify(
      tx,
      prop.usuarioDadorId,
      'A sua proposta foi aceite',
      `A proposta para o pedido n.º ${pedido.id} foi aceite. Contrato ${numeroContrato} criado — ${n} ${n === 1 ? 'prestação' : 'prestações'} de ${valorParcela.toLocaleString('pt-PT')} Kz.`,
    )
    await notifyAdmins(
      tx,
      'Novo contrato criado',
      `O contrato ${numeroContrato} foi criado para o pedido ${pedido.id}, no valor de ${valor.toLocaleString('pt-PT')} Kz.`,
    )
  })

  return { contratoId, numeroContrato, valorParcela, n, totalDevido }
}
