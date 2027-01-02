import { z } from 'zod'

export const registrationPhone = z.string().trim()
  .min(1, 'Indique o telefone.')
  .refine(value => /^\+?[\d ()-]+$/.test(value) && value.replace(/\D/g, '').length >= 9 && value.replace(/\D/g, '').length <= 15,
    'Introduza um telefone válido com 9 a 15 dígitos.')

export const registrationNif = z.string().trim().toUpperCase()
  .regex(/^\d{9}[A-Z]{2}\d{3}$/, 'Indique um NIF com 9 dígitos, 2 letras e 3 dígitos.')
