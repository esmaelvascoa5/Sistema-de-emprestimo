'use server'

import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { penalizacao, session, user } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { ensureSchema } from '@/lib/db/ensure'
import { ok, fail, firstIssue, notify } from '@/lib/action-utils'
import { PENALIZACAO_STATUS, PENALIZACAO_TIPOS } from '@/lib/status'
import { addCalendarDays, penaltyStartDate } from '@/lib/penalty-dates'
import type { ActionResult } from '@/components/action-button'

const createSchema = z.object({
  usuarioId: z.string().min(1, 'Selecione o utilizador.'),
  tipo: z.enum(PENALIZACAO_TIPOS as [string, ...string[]]),
  motivo: z.string().trim().min(5, 'Descreva o motivo com pelo menos 5 caracteres.').max(300),
  dataInicio: z.string().min(1, 'Indique a data de início.'),
  dataFim: z.string().optional().default(''),
})

export async function createPenalty(input: z.infer<typeof createSchema>): Promise<ActionResult> {
  await requireAdmin()
  await ensureSchema()
  const parsed = createSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data


  const [target] = await db.select({ id: user.id, status: user.status, tipo: user.tipo }).from(user).where(eq(user.id, data.usuarioId))
  if (!target) return fail('Utilizador não encontrado.')
  if (target.tipo === 'ADMIN') return fail('Não é possível penalizar uma conta administrativa.')

  const dataInicio = penaltyStartDate()
  const dataFim = addCalendarDays(dataInicio, 7)

  await db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, data.usuarioId)).for('update')
    await tx.insert(penalizacao).values({
      usuarioId: data.usuarioId,
      tipo: data.tipo,
      motivo: data.motivo,
      dataInicio,
      dataFim,
      status: 'ATIVA',
    })

    if (data.tipo === 'SUSPENSAO' || data.tipo === 'BLOQUEIO_TEMPORARIO') {
      await tx.update(user).set({ status: 'SUSPENSO', updatedAt: new Date() }).where(eq(user.id, data.usuarioId))
      await tx.delete(session).where(eq(session.userId, data.usuarioId))
    }

    const label = data.tipo === 'SUSPENSAO' ? 'suspensão' : data.tipo === 'BLOQUEIO_TEMPORARIO' ? 'bloqueio temporário' : data.tipo.toLowerCase()
    await notify(
      tx,
      data.usuarioId,
      'Penalização aplicada',
      `Foi aplicada uma ${label} à sua conta. Motivo: ${data.motivo}.`,
    )
  })

  return ok('Penalização registada.')
}

const statusSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(PENALIZACAO_STATUS as [string, ...string[]]),
})

export async function updatePenaltyStatus(input: z.infer<typeof statusSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { id, status } = parsed.data

  const [pen] = await db.select().from(penalizacao).where(eq(penalizacao.id, id))
  if (!pen) return fail('Penalização não encontrada.')
  if (pen.status === status) return ok('A penalização já se encontra nesse estado.')

  await db.transaction(async (tx) => {
    await tx
      .update(penalizacao)
      .set({ status, dataFim: status === 'ATIVA' ? pen.dataFim : new Date().toISOString().slice(0, 10) })
      .where(eq(penalizacao.id, id))

    const eraRestritiva = pen.tipo === 'SUSPENSAO' || pen.tipo === 'BLOQUEIO_TEMPORARIO'
    if (eraRestritiva && status !== 'ATIVA') {
      const outras = await tx
        .select({ id: penalizacao.id })
        .from(penalizacao)
        .where(and(eq(penalizacao.usuarioId, pen.usuarioId), eq(penalizacao.status, 'ATIVA')))
      const aindaSuspenso = outras.some((o) => o.id !== id)
      if (!aindaSuspenso) {
        const [u] = await tx.select({ status: user.status, tipo: user.tipo }).from(user).where(eq(user.id, pen.usuarioId))
        if (u && u.status === 'SUSPENSO' && u.tipo !== 'ADMIN') {
          await tx.update(user).set({ status: 'ATIVO', updatedAt: new Date() }).where(eq(user.id, pen.usuarioId))
          await notify(
            tx,
            pen.usuarioId,
            'Penalização levantada',
            'A suspensão da sua conta foi levantada. Já pode iniciar sessão.',
          )
        }
      }
    }
  })

  return ok('Estado da penalização atualizado.')
}
