export function calculateExtensionFee(input: {
  principal: number
  juros: number
  pago: number
  multa?: number
  agreed: boolean
  vencimento: string
  novaData: string
}) {
  const days = Math.max(0, Math.round((Date.parse(input.novaData) - Date.parse(input.vencimento)) / 86400000))
  const weeks = Math.ceil(days / 7)
  const requestedPercent = weeks * 2
  const installment = Math.max(0, input.principal + input.juros)
  const unpaid = Math.max(0, installment - input.pago)
  // An extension recorded as a late fine shares the 2% ceiling with existing fines.
  const requestedFee = Math.round(unpaid * requestedPercent) / 100
  const remainingLimit = Math.max(0, Math.round(installment * 2) / 100 - (input.multa ?? 0))
  const fee = input.agreed ? Math.round(Math.min(requestedFee, remainingLimit) * 100) / 100 : 0
  const outstanding = Math.max(0, input.principal + input.juros + (input.multa ?? 0) - input.pago)
  const round = (value: number) => Math.round(value * 100) / 100
  return {
    days, weeks, agreed: input.agreed, requestedPercent, requestedFee, fee,
    outstanding: round(outstanding),
    projectedTotal: round(outstanding + requestedFee),
    total: round(outstanding + fee),
  }
}

export function extensionWarningReason(requestId: number) {
  return `Advertência automática por extensão recusada. Pedido de extensão ${requestId}. Regularize a prestação vencida para voltar a solicitar empréstimos.`
}
