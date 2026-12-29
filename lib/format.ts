const kzNumber = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 })
const kzNumber2 = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateFmt = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('pt-PT', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const monthFmt = new Intl.DateTimeFormat('pt-PT', { month: 'short', year: '2-digit' })

function toNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined) return 0
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export function formatKz(value: number | string | null | undefined, decimals = false) {
  const n = toNumber(value)
  return `${decimals ? kzNumber2.format(n) : kzNumber.format(Math.round(n))} Kz`
}

export function formatKzCompact(value: number | string | null | undefined) {
  const n = toNumber(value)
  const abs = Math.abs(n)
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} mil M Kz`
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} M Kz`
  if (abs >= 1_000) return `${(n / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 0 })} mil Kz`
  return `${kzNumber.format(n)} Kz`
}

export function formatNumber(value: number | string | null | undefined, decimals = 0) {
  const n = toNumber(value)
  return new Intl.NumberFormat('pt-PT', { maximumFractionDigits: decimals }).format(n)
}

export function formatPercent(value: number | string | null | undefined, decimals = 1) {
  const n = toNumber(value)
  return `${n.toLocaleString('pt-PT', { maximumFractionDigits: decimals })}%`
}

export function toDate(value: Date | string | null | undefined) {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatDate(value: Date | string | null | undefined) {
  const d = toDate(value)
  return d ? dateFmt.format(d) : '—'
}

export function formatDateTime(value: Date | string | null | undefined) {
  const d = toDate(value)
  return d ? dateTimeFmt.format(d) : '—'
}

export function formatMonth(value: Date | string) {
  return monthFmt.format(new Date(value)).replace('.', '')
}

export function daysAgo(value: Date | string | null | undefined) {
  const d = toDate(value)
  if (!d) return '—'
  const diff = Math.floor((Date.now() - d.getTime()) / 86400000)
  if (diff <= 0) return 'hoje'
  if (diff === 1) return 'há 1 dia'
  if (diff < 30) return `há ${diff} dias`
  const months = Math.floor(diff / 30)
  return months === 1 ? 'há 1 mês' : `há ${months} meses`
}

export function initials(name: string, sobrenome?: string | null) {
  const a = (name ?? '').trim().charAt(0)
  const b = (sobrenome ?? '').trim().charAt(0)
  return `${a}${b}`.toUpperCase() || 'KX'
}

export function fullName(user: { name: string; sobrenome?: string | null }) {
  return `${user.name} ${user.sobrenome ?? ''}`.trim()
}

export function slug(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
