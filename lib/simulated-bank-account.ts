import { randomInt } from 'node:crypto'
import { ibanFromAngolanNba } from '@/lib/angolan-iban'

const codes: Record<string, string> = {
  BPC: '0010', BCI: '0005', BFA: '0006', BAI: '0040', SOL: '0044',
  CAIXAGERALDEANGOLA: '0004', MILLENNIUMATLANTICO: '0055',
  STANDARDBANKANGOLA: '0060', BIC: '0051', YETU: '0066', KEVE: '0047',
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function bankCode(name: string, abbreviation?: string | null) {
  const short = normalize(abbreviation ?? '')
  if (codes[short]) return codes[short]
  const full = normalize(name)
  const aliases: Record<string, string> = {
    BANCODEPOUPANCAECREDITO: '0010',
    BANCODECOMERCIOEINDUSTRIA: '0005', BANCOCOMERCIOEINDUSTRIA: '0005', BANCODEFOMENTOANGOLA: '0006',
    BANCOANGOLANODEINVESTIMENTOS: '0040', BANCOSOL: '0044',
    CAIXAGERALDEANGOLA: '0004',
    BANCOMILLENNIUMATLANTICO: '0055', STANDARDBANKANGOLA: '0060',
    BANCOBIC: '0051', BANCOYETU: '0066', BANCOKEVE: '0047',
  }
  return codes[full] ?? aliases[full] ?? null
}

export function nbaCheckDigits(prefix: string) {
  if (!/^\d{19}$/.test(prefix)) return null
  const remainder = [...`${prefix}00`].reduce((n, digit) => (n * 10 + Number(digit)) % 97, 0)
  return String(98 - remainder).padStart(2, '0')
}

export function validSimulatedNba(nba: string, code: string) {
  return /^\d{21}$/.test(nba) && nba.startsWith(code) && nba.slice(-2) === nbaCheckDigits(nba.slice(0, 19))
}

export function generateSimulatedAccount(code: string) {
  if (!/^\d{4}$/.test(code)) throw new Error('Código bancário inválido.')
  const account = Array.from({ length: 11 }, () => String(randomInt(10))).join('')
  const prefix = code + '0001' + account
  const nba = prefix + nbaCheckDigits(prefix)
  return { nba, iban: ibanFromAngolanNba(nba)! }
}
