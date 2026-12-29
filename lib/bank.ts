export type ContaResumo = {
  id: number
  iban: string | null
  express: string | null
  numero_conta: string
  banco_id: number
  banco_nome: string
}

export function normalizeIban(value: string) {
  return value.replace(/\s+/g, '').toUpperCase()
}

export function normalizeExpress(value: string) {
  return value.replace(/\D/g, '')
}

export function ibanError(value: string) {
  const iban = normalizeIban(value)
  if (!/^AO\d{23}$/.test(iban)) return 'O IBAN angolano deve começar por AO e ter 25 caracteres.'
  return null
}

export function expressError(value: string) {
  const express = normalizeExpress(value)
  if (express.length < 9 || express.length > 12) return 'O número Express deve ter entre 9 e 12 dígitos.'
  return null
}

export function phoneError(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 9 || digits.length > 15) return 'Indique um número de telefone válido.'
  return null
}
