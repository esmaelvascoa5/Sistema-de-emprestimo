import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pedidoExtensaoPagamento, contratoEmprestimo, parcelasEmprestimo, user } from '@/lib/db/schema'

export async function getCreditorExtensionRequests(creditorId: string) {
  return db.select({
    id: pedidoExtensaoPagamento.id,
    contrato: contratoEmprestimo.numeroContrato,
    numeroParcela: parcelasEmprestimo.numeroParcelas,
    vencimentoActual: parcelasEmprestimo.dataVencimento,
    dataSolicitada: pedidoExtensaoPagamento.dataSolicitada,
    valorEncargo: pedidoExtensaoPagamento.valorEncargo,
    valorTotal: pedidoExtensaoPagamento.valorTotal,
    motivo: pedidoExtensaoPagamento.motivo,
    estado: pedidoExtensaoPagamento.estado,
    devedor: user.name,
    sobrenome: user.sobrenome,
  }).from(pedidoExtensaoPagamento)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, pedidoExtensaoPagamento.contratoId))
    .innerJoin(parcelasEmprestimo, eq(parcelasEmprestimo.id, pedidoExtensaoPagamento.parcelaId))
    .innerJoin(user, eq(user.id, pedidoExtensaoPagamento.devedorId))
    .where(and(eq(pedidoExtensaoPagamento.credorId, creditorId), eq(pedidoExtensaoPagamento.estado, 'PENDENTE')))
}
