import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pedidoExtensaoPagamento as requests, contratoEmprestimo, parcelasEmprestimo as installments, user } from '@/lib/db/schema'

export async function getExtensionRequests(userId: string, papel: 'CREDOR' | 'DEVEDOR') {
  const rows = await db.select({
    id: requests.id, contrato: contratoEmprestimo.numeroContrato,
    numeroParcela: installments.numeroParcelas, vencimentoActual: installments.dataVencimento,
    dataSolicitada: requests.dataSolicitada, motivo: requests.motivo, estado: requests.estado,
    valorProposto: requests.valorProposto, dataProposta: requests.dataProposta,
    proponente: requests.proponente, resposta: requests.resposta,
    nome: user.name, sobrenome: user.sobrenome,
    principal: installments.valorPrincipal, juros: installments.valorJuros,
    multa: installments.valorMulta, pago: installments.valorPago,
  }).from(requests)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, requests.contratoId))
    .innerJoin(installments, eq(installments.id, requests.parcelaId))
    .innerJoin(user, eq(user.id, papel === 'CREDOR' ? requests.devedorId : requests.credorId))
    .where(and(eq(papel === 'CREDOR' ? requests.credorId : requests.devedorId, userId),
      inArray(requests.estado, ['PENDENTE', 'AGUARDA_DEVEDOR', 'AGUARDA_CREDOR'])))
  return rows.map(({ principal, juros, multa, pago, ...row }) => ({
    ...row, saldo: Math.round((Number(principal) + Number(juros) + Number(multa) - Number(pago)) * 100) / 100,
  }))
}
