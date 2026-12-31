import { z } from 'zod'

export const documentNumberPattern = /^\d{9}[A-Z]{2}\d{3}$/
export const incomeFileSchema = z.file()
  .min(1, 'Selecione um ficheiro válido.')
  .max(5_000_000, 'O ficheiro deve ter até 5 MB.')
  .mime(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])

export function normalizeDocumentNumber(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14)
}
