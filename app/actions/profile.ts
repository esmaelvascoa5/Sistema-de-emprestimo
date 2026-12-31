'use server'

import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { municipios, user } from '@/lib/db/schema'
import { requireUser } from '@/lib/session'
import { ok, fail, firstIssue } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const profileSchema = z.object({
  telefone2: z.string().trim().max(30).optional().default(''),
  rendimentoMensal: z.string().trim().regex(/^\d{1,13}(\.\d{1,2})?$/).or(z.literal('')).optional().default(''),
  despesasMensais: z.string().trim().regex(/^\d{1,13}(\.\d{1,2})?$/).or(z.literal('')).optional().default(''),
  email: z.string().trim().toLowerCase().email('Indique um e-mail válido.').max(191),
  municipioId: z.number().int().positive().nullable(),
  name: z.string().trim().min(2, 'Indique o nome próprio.').max(60),
  sobrenome: z.string().trim().min(2, 'Indique o sobrenome.').max(90),
  telefone: z.string().trim().max(30).optional().default(''),
  nif: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{9}[A-Z]{2}\d{3}$/, 'O NIF deve ter 14 caracteres: 9 dígitos, 2 letras e 3 dígitos (ex.: 007410994LA046).')
    .or(z.literal(''))
    .optional()
    .default(''),
})

export async function updateOwnProfile(input: z.infer<typeof profileSchema>): Promise<ActionResult> {
  const userSession = await requireUser()
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, d.email)).limit(1)
  if (existing && existing.id !== userSession.id) return fail('Este e-mail já está associado a outro utilizador.')
  if (d.municipioId !== null) {
    const [municipio] = await db.select({ id: municipios.id }).from(municipios).where(eq(municipios.id, d.municipioId))
    if (!municipio) return fail('O município selecionado não existe.')
  }
  await db
    .update(user)
    .set({
      email: d.email,
      ...(d.email !== userSession.email ? { emailVerified: false } : {}),
      name: d.name,
      sobrenome: d.sobrenome,
      telefone: d.telefone || null,
      telefone2: d.telefone2 || null,
      rendimentoMensal: d.rendimentoMensal || null,
      despesasMensais: d.despesasMensais || null,
      nif: d.nif || null,
      municipio_id: d.municipioId,
      updatedAt: new Date(),
    })
    .where(eq(user.id, userSession.id))
  return ok('Perfil atualizado.')
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Introduza a palavra-passe atual.'),
    newPassword: z.string().min(8, 'A nova palavra-passe deve ter pelo menos 8 caracteres.').max(72),
    confirmPassword: z.string().min(1, 'Confirme a nova palavra-passe.'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'A confirmação não corresponde à nova palavra-passe.',
    path: ['confirmPassword'],
  })

export async function changeOwnPassword(input: z.infer<typeof passwordSchema>): Promise<ActionResult> {
  await requireUser()
  const parsed = passwordSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  try {
    await auth.api.changePassword({
      headers: await headers(),
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
    })
  } catch (err) {
    console.log('[v0] Falha ao alterar palavra-passe:', err)
    return fail('A palavra-passe atual não está correta.')
  }
  return ok('Palavra-passe alterada. As outras sessões foram encerradas.')
}
