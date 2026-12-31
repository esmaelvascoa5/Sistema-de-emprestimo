'use server'

import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { contratoEmprestimo, politicaMora } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { fail, firstIssue, ok } from '@/lib/action-utils'

const schema = z.object({
  contratoId: z.coerce.number().int().positive(),
  diasTolerancia: z.coerce.number().int().min(0).max(30),
  percentualMulta: z.coerce.number().finite().min(0).max(2),
  taxaDiariaExtensao: z.coerce.number().finite().min(0).max(2).default(0),
  referenciaAcordo: z.string().trim().min(5).max(191),
  confirmado: z.boolean(),
})

export async function saveCollectionPolicy(input: z.infer<typeof schema>) {
  await requireAdmin()
  const parsed = schema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  if (!d.confirmado) return fail('Confirme que as condições constam do acordo aplicável.')
  const [contract] = await db.select({ id: contratoEmprestimo.id }).from(contratoEmprestimo)
    .where(eq(contratoEmprestimo.id, d.contratoId)).limit(1)
  if (!contract) return fail('Contrato não encontrado.')
  const values = {
    contratoId: d.contratoId, diasTolerancia: d.diasTolerancia,
    percentualMulta: String(d.percentualMulta), referenciaAcordo: d.referenciaAcordo,
    taxaDiariaExtensao: String(d.taxaDiariaExtensao),
  }
  await db.insert(politicaMora).values(values).onDuplicateKeyUpdate({ set: values })
  return ok('Condições de mora registadas para este contrato.')
}
