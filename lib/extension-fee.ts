export function calculateExtensionFee(input: {
  principal: number
  juros: number
  pago: number
  multa?: number
  taxaDiaria: number
  vencimento: string
  novaData: string
}) {
  const days = Math.max(0, Math.round((Date.parse(input.novaData) - Date.parse(input.vencimento)) / 86400000))
  const base = Math.max(0, input.principal + input.juros - input.pago)
  const fee = Math.round(base * input.taxaDiaria / 100 * days * 100) / 100
  const outstanding = Math.max(0, input.principal + input.juros + (input.multa ?? 0) - input.pago)
  return { days, fee, outstanding: Math.round(outstanding * 100) / 100, total: Math.round((outstanding + fee) * 100) / 100 }
}

export function extensionWarningReason(requestId: number) {
  return `Advertência automática por extensão recusada. Pedido de extensão ${requestId}. Regularize a prestação vencida para voltar a solicitar empréstimos.`
}
