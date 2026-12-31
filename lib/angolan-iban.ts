// The bank supplies the NBA. This only derives its international representation.
export function ibanFromAngolanNba(value: string): string | null {
  const nba = value.replace(/\s/g, '')
  if (!/^\d{21}$/.test(nba)) return null
  const remainder = [...`${nba}102400`].reduce((acc, digit) => (acc * 10 + Number(digit)) % 97, 0)
  return `AO${String(98 - remainder).padStart(2, '0')}${nba}`
}
