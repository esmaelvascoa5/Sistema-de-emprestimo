import { and, eq } from 'drizzle-orm'
import {
  atrasoEmprestimo,
  contratoEmprestimo,
  distribuicaoPagamento,
  pagamento,
  parcelasEmprestimo,
  participantesEmprestimo,
  pedidoExtensaoPagamento,
  penalizacao,
  receitaPlataforma,
} from '@/lib/db/schema'
import type { Tx } from '@/lib/action-utils'
import { today } from '@/lib/action-utils'
import { addCalendarDays } from '@/lib/penalty-dates'
import { extensionWarningReason } from '@/lib/extension-fee'

function round2(n: number) {
  return Math.round(n * 100) / 100
}

/**
 * Applies a confirmed payment to its installment: registers the paid amount,
 * closes any open overdue record, distributes the funds across the lenders
 * who co-funded the contract and concludes the contract when fully repaid.
 */
export async function applyPaymentEffects(tx: Tx, pagamentoId: number) {
  const [pg] = await tx.select().from(pagamento).where(eq(pagamento.id, pagamentoId))
  if (!pg) throw new Error('Pagamento não encontrado.')

  const valor = Number(pg.valor)
  const configuredPercent = Number(process.env.PLATFORM_COMMISSION_PERCENT ?? '2')
  const percent = Number.isFinite(configuredPercent) && configuredPercent >= 0 && configuredPercent <= 20 ? configuredPercent : 2
  const commission = round2((valor * percent) / 100)
  const creditorNet = round2(Math.max(0, valor - commission))
  await tx.update(pagamento).set({ taxaPlataforma: String(commission) }).where(eq(pagamento.id, pg.id))
  await tx.insert(receitaPlataforma).values({
    pagamentoId: pg.id,
    contratoId: pg.contratoEmprestimoId,
    percentual: String(percent),
    valorBruto: String(valor),
    valorComissao: String(commission),
    valorCredores: String(creditorNet),
  })

  if (pg.parcelaId) {
    const [parcela] = await tx
      .select()
      .from(parcelasEmprestimo)
      .where(eq(parcelasEmprestimo.id, pg.parcelaId))
    if (parcela && parcela.status !== 'PAGA') {
      const emFalta = round2(
        Number(parcela.valorPrincipal) +
          Number(parcela.valorJuros) +
          Number(parcela.valorMulta) -
          Number(parcela.valorPago),
      )
      const pago = round2(Number(parcela.valorPago) + valor)
      const novoStatus = valor >= emFalta ? 'PAGA' : 'PARCIAL'
      await tx
        .update(parcelasEmprestimo)
        .set({ valorPago: String(Math.min(pago, Number(parcela.valorPrincipal) + Number(parcela.valorJuros) + Number(parcela.valorMulta))), status: novoStatus })
        .where(eq(parcelasEmprestimo.id, parcela.id))

      if (novoStatus === 'PAGA') {
        const recusados = await tx.select({ id: pedidoExtensaoPagamento.id }).from(pedidoExtensaoPagamento)
          .where(and(eq(pedidoExtensaoPagamento.parcelaId, parcela.id), eq(pedidoExtensaoPagamento.estado, 'RECUSADA')))
        for (const pedido of recusados) {
          await tx.update(penalizacao).set({ status: 'LEVANTADA' }).where(and(
            eq(penalizacao.usuarioId, pg.usuarioSolicitanteId), eq(penalizacao.tipo, 'ADVERTENCIA'),
            eq(penalizacao.status, 'ATIVA'), eq(penalizacao.motivo, extensionWarningReason(pedido.id)),
          ))
        }
        await tx
          .update(atrasoEmprestimo)
          .set({ status: 'REGULARIZADO' })
          .where(and(eq(atrasoEmprestimo.parcelaId, parcela.id), eq(atrasoEmprestimo.status, 'ABERTO')))
      }
    }
  }

  const participantes = await tx
    .select()
    .from(participantesEmprestimo)
    .where(eq(participantesEmprestimo.contratoEmprestimoId, pg.contratoEmprestimoId))

  const existing = await tx
    .select({ id: distribuicaoPagamento.id })
    .from(distribuicaoPagamento)
    .where(eq(distribuicaoPagamento.pagamentoId, pg.id))

  if (existing.length === 0 && participantes.length > 0) {
    const dataDistribuicao = new Date(pg.dataPagamento).toISOString().slice(0, 10)
    await tx.insert(distribuicaoPagamento).values(
      participantes.map((parte) => ({
        pagamentoId: pg.id,
        participanteEmprestimoId: parte.id,
        valorDistribuido: String(round2((creditorNet * Number(parte.percentualParticipacao)) / 100)),
        dataDistribuicao,
        status: 'PAGO',
      })),
    )
  }

  const parcelas = await tx
    .select({ status: parcelasEmprestimo.status, due: parcelasEmprestimo.dataVencimento,
      principal: parcelasEmprestimo.valorPrincipal, interest: parcelasEmprestimo.valorJuros,
      fine: parcelasEmprestimo.valorMulta, paid: parcelasEmprestimo.valorPago })
    .from(parcelasEmprestimo)
    .where(eq(parcelasEmprestimo.contratoEmprestimoId, pg.contratoEmprestimoId))

  if (parcelas.length > 0 && parcelas.every((p) => p.status === 'PAGA')) {
    await tx
      .update(contratoEmprestimo)
      .set({ status: 'CONCLUIDO' })
      .where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
  } else {
    const [contrato] = await tx
      .select({ status: contratoEmprestimo.status })
      .from(contratoEmprestimo)
      .where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
    const overdue = parcelas.filter((p) => p.status !== 'PAGA' && p.due.toISOString().slice(0, 10) < today() &&
      Number(p.principal) + Number(p.interest) + Number(p.fine) > Number(p.paid))
    if (contrato?.status === 'ATIVO' && overdue.length > 0) {
      await tx
        .update(contratoEmprestimo)
        .set({ status: 'EM_ATRASO' })
        .where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
    }
    if ((contrato?.status === 'EM_ATRASO' || contrato?.status === 'EM_INCUMPRIMENTO') && overdue.length === 0) {
      await tx
        .update(contratoEmprestimo)
        .set({ status: 'ATIVO' })
        .where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
    }
    if (contrato?.status === 'EM_INCUMPRIMENTO' && overdue.length > 0 &&
      !overdue.some((p) => p.due.toISOString().slice(0, 10) < addCalendarDays(today(), -30))) {
      await tx.update(contratoEmprestimo).set({ status: 'EM_ATRASO' }).where(eq(contratoEmprestimo.id, pg.contratoEmprestimoId))
    }
  }
}

export function addMonths(base: Date, months: number) {
  const d = new Date(base.getTime())
  d.setMonth(d.getMonth() + months)
  return d
}
