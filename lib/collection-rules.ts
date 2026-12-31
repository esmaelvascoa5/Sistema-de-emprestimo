export function collectionStage(days: number) {
  if (days < -7) return null
  if (days < 0) return 'PROXIMO'
  if (days === 0) return 'VENCIMENTO'
  if (days <= 3) return 'ATRASO_1_3'
  if (days <= 7) return 'ATRASO_4_7'
  if (days <= 15) return 'CONTACTO'
  if (days <= 30) return 'RENEGOCIACAO'
  return 'ANALISE_INCUMPRIMENTO'
}

export function agreedMoraFee(installment: number, percent: number, daysLate: number, graceDays: number) {
  if (![installment, percent, daysLate, graceDays].every(Number.isFinite) ||
    installment <= 0 || percent <= 0 || percent > 2 || daysLate <= graceDays) return 0
  return Math.round(installment * percent) / 100
}
