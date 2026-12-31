export function installmentDates(first: string, count: number, periodicity: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(first) || !Number.isInteger(count) || count < 1 || count > 3) return []
  const start = new Date(`${first}T00:00:00.000Z`)
  if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== first) return []

  const year = start.getUTCFullYear()
  const month = start.getUTCMonth()
  const day = start.getUTCDate()
  return Array.from({ length: count }, (_, index) => {
    if (periodicity === 'MENSAL') {
      const target = new Date(Date.UTC(year, month + index, 1))
      const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
      target.setUTCDate(Math.min(day, lastDay))
      return target.toISOString().slice(0, 10)
    }
    const target = new Date(start)
    target.setUTCDate(day + index * (periodicity === 'QUINZENAL' ? 15 : 7))
    return target.toISOString().slice(0, 10)
  })
}
