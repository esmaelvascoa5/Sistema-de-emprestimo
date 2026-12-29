'use server'

import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { municipios, provincias, user } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { ok, fail, firstIssue } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const provinciaSchema = z.object({
  nome: z.string().trim().min(3, 'Indique o nome da província.').max(80),
  sigla: z.string().trim().min(2, 'Indique a sigla.').max(5).toUpperCase(),
})

export async function createProvincia(input: z.infer<typeof provinciaSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = provinciaSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [dup] = await db.select({ id: provincias.id }).from(provincias).where(eq(provincias.nome, parsed.data.nome))
  if (dup) return fail('Já existe uma província com esse nome.')
  await db.insert(provincias).values(parsed.data)
  return ok('Província criada.')
}

export async function updateProvincia(
  input: z.infer<typeof provinciaSchema> & { id: number },
): Promise<ActionResult> {
  await requireAdmin()
  const parsed = provinciaSchema.extend({ id: z.coerce.number().int().positive() }).safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [prov] = await db.select({ id: provincias.id }).from(provincias).where(eq(provincias.id, parsed.data.id))
  if (!prov) return fail('Província não encontrada.')
  await db
    .update(provincias)
    .set({ nome: parsed.data.nome, sigla: parsed.data.sigla })
    .where(eq(provincias.id, prov.id))
  return ok('Província atualizada.')
}

export async function deleteProvincia(id: number): Promise<ActionResult> {
  await requireAdmin()
  const parsed = z.coerce.number().int().positive().safeParse(id)
  if (!parsed.success) return fail('Província inválida.')
  const mun = await db
    .select({ id: municipios.id })
    .from(municipios)
    .where(eq(municipios.provinciaId, parsed.data))
  if (mun.length > 0) return fail('Remova primeiro os municípios associados a esta província.')
  await db.delete(provincias).where(eq(provincias.id, parsed.data))
  return ok('Província eliminada.')
}

const municipioSchema = z.object({
  provinciaId: z.coerce.number().int().positive('Selecione a província.'),
  nome: z.string().trim().min(2, 'Indique o nome do município.').max(80),
})

export async function createMunicipio(input: z.infer<typeof municipioSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = municipioSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [prov] = await db
    .select({ id: provincias.id })
    .from(provincias)
    .where(eq(provincias.id, parsed.data.provinciaId))
  if (!prov) return fail('Província não encontrada.')
  await db.insert(municipios).values(parsed.data)
  return ok('Município adicionado.')
}

export async function updateMunicipio(input: { id: number; nome: string }): Promise<ActionResult> {
  await requireAdmin()
  const parsed = z
    .object({ id: z.coerce.number().int().positive(), nome: z.string().trim().min(2, 'Indique o nome do município.').max(80) })
    .safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [mun] = await db.select({ id: municipios.id }).from(municipios).where(eq(municipios.id, parsed.data.id))
  if (!mun) return fail('Município não encontrado.')
  await db.update(municipios).set({ nome: parsed.data.nome }).where(eq(municipios.id, mun.id))
  return ok('Município atualizado.')
}

export async function deleteMunicipio(id: number): Promise<ActionResult> {
  await requireAdmin()
  const parsed = z.coerce.number().int().positive().safeParse(id)
  if (!parsed.success) return fail('Município inválido.')
  const [inUse] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.municipio_id, parsed.data))
    .limit(1)
  if (inUse) return fail('Existem utilizadores registados neste município. Não é possível eliminá-lo.')
  await db.delete(municipios).where(eq(municipios.id, parsed.data))
  return ok('Município eliminado.')
}
