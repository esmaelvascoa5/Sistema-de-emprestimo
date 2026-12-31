import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  condicoesEmprestimo,
  contratoEmprestimo,
  participantesEmprestimo,
  parcelasEmprestimo,
  pedidoEmprestimo,
  propostaEmprestimo,
} from '@/lib/db/schema'
import { installmentDates } from '@/lib/installment-schedule'
import { notify, notifyAdmins } from '@/lib/action-utils'
import { hasActiveLoanPenalty } from '@/lib/loan-eligibility'

const round2 = (n: number) => Math.round(n * 100) / 100

type Proposta = typeof propostaEmprestimo.$inferSelect
type Pedido = typeof pedidoEmprestimo.$inferSelect

export class LoanStateConflict extends Error {}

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

  const today = new Date().toISOString().slice(0, 10)
  const firstDate = prop.dataPrimeiraPrestacao || installmentDates(today, 2, 'MENSAL')[1]
  const dates = installmentDates(firstDate, n, prop.periodicidade || 'MENSAL')
  if (dates.length !== n) throw new Error('Data da primeira prestação inválida.')
  const vencimentoFinal = new Date(`${dates[n - 1]}T00:00:00.000Z`)
  const ano = new Date().getFullYear()
  const numeroContrato = `KX-${ano}-${randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase()}`

  let contratoId = 0
  await db.transaction(async (tx) => {
    const [currentRequest] = await tx.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, pedido.id)).for('update')
    const [currentProposal] = await tx.select().from(propostaEmprestimo).where(eq(propostaEmprestimo.id, prop.id)).for('update')
    if (!currentRequest || currentRequest.status !== 'PENDENTE' || !currentProposal || currentProposal.status !== 'PENDENTE') {
      throw new LoanStateConflict('O pedido e a proposta devem estar pendentes para criar o contrato.')
    }
    if (await hasActiveLoanPenalty(currentRequest.usuarioSolicitanteId, tx)) {
      throw new LoanStateConflict('O devedor está suspenso ou possui uma penalização em vigor.')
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
        dataInicio: dates[0],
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
        dataVencimento: new Date(`${dates[i]}T00:00:00.000Z`),
        status: 'PENDENTE',
      })),
    )

    await tx
      .update(propostaEmprestimo)
      .set({ status: 'ACEITE' })
      .where(eq(propostaEmprestimo.id, prop.id))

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

    await tx.update(pedidoEmprestimo).set({ status: 'APROVADO' }).where(eq(pedidoEmprestimo.id, pedido.id))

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
