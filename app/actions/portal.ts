'use server'

import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { notificacoes } from '@/lib/db/schema'
import { requireUser } from '@/lib/session'
import { ok, fail, firstIssue } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const idSchema = z.object({ id: z.coerce.number().int().positive() })

export async function markOwnNotificationRead(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireUser()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .update(notificacoes)
    .set({ lida: true })
    .where(and(eq(notificacoes.id, parsed.data.id), eq(notificacoes.usuarioId, me.id)))
  return ok('Notificação marcada como lida.')
}

export async function markOwnNotificationUnread(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireUser()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .update(notificacoes)
    .set({ lida: false })
    .where(and(eq(notificacoes.id, parsed.data.id), eq(notificacoes.usuarioId, me.id)))
  return ok('Notificação marcada como não lida.')
}

export async function markAllOwnNotificationsRead(): Promise<ActionResult> {
  const me = await requireUser()
  await db
    .update(notificacoes)
    .set({ lida: true })
    .where(and(eq(notificacoes.usuarioId, me.id), eq(notificacoes.lida, false)))
  return ok('Todas as notificações foram marcadas como lidas.')
}

export async function deleteOwnNotification(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const me = await requireUser()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .delete(notificacoes)
    .where(and(eq(notificacoes.id, parsed.data.id), eq(notificacoes.usuarioId, me.id)))
  return ok('Notificação eliminada.')
}
