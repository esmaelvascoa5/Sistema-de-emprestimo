/** Simple-interest estimate used by request previews and default loan terms. */
export function estimateSimpleLoan(principal: number, monthlyRatePercent: number, installments: number) {
  const amount = Number.isFinite(principal) ? Math.max(0, principal) : 0
  const rate = Number.isFinite(monthlyRatePercent) ? Math.max(0, monthlyRatePercent) : 0
  const count = Number.isFinite(installments) ? Math.max(1, Math.floor(installments)) : 1
  const total = amount * (1 + (rate / 100) * count)
  return { total: Math.round(total * 100) / 100, installment: Math.round((total / count) * 100) / 100 }
}
