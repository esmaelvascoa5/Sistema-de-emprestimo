/** Allocate an explicitly agreed outstanding balance without losing prior payments. */
export function allocateAgreedBalance(input: {
  principal: number; juros: number; multa: number; pago: number; saldoAcordado: number
}) {
  const cents = (value: number) => Math.round(value * 100)
  const total = cents(input.saldoAcordado) + cents(input.pago)
  const principal = Math.min(cents(input.principal), total)
  const multa = Math.min(cents(input.multa), total - principal)
  const juros = total - principal - multa
  const money = (value: number) => (value / 100).toFixed(2)
  return { valorPrincipal: money(principal), valorMulta: money(multa), valorJuros: money(juros) }
}
