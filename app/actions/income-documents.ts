'use server'

import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { comprovativoRendimento } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { fail, ok } from '@/lib/action-utils'

export async function reviewIncomeDocument(input: { id: number; status: 'VALIDADO' | 'REJEITADO' }) {
  await requireAdmin()
  const parsed = z.object({ id: z.number().int().positive(), status: z.enum(['VALIDADO', 'REJEITADO']) }).safeParse(input)
  if (!parsed.success) return fail('Dados de revisão inválidos.')
  const [document] = await db.select({ id: comprovativoRendimento.id }).from(comprovativoRendimento)
    .where(eq(comprovativoRendimento.id, parsed.data.id)).limit(1)
  if (!document) return fail('Comprovativo não encontrado.')
  await db.update(comprovativoRendimento).set({ status: parsed.data.status }).where(eq(comprovativoRendimento.id, document.id))
  return ok('Revisão guardada.')
}
