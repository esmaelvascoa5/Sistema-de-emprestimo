export function calculateExtensionFee(input: {
  principal: number
  juros: number
  pago: number
  taxaDiaria: number
  vencimento: string
  novaData: string
}) {
  const days = Math.max(0, Math.round((Date.parse(input.novaData) - Date.parse(input.vencimento)) / 86400000))
  const base = Math.max(0, input.principal + input.juros - input.pago)
  const fee = Math.round(base * input.taxaDiaria / 100 * days * 100) / 100
  return { days, fee }
}
