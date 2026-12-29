'use server'

import { z } from 'zod'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { notificacoes, user } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { ok, fail, firstIssue } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const idSchema = z.object({ id: z.coerce.number().int().positive() })

export async function markNotificationRead(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const admin = await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .update(notificacoes)
    .set({ lida: true })
    .where(and(eq(notificacoes.id, parsed.data.id), eq(notificacoes.usuarioId, admin.id)))
  return ok('Notificação marcada como lida.')
}

export async function markNotificationUnread(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const admin = await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .update(notificacoes)
    .set({ lida: false })
    .where(and(eq(notificacoes.id, parsed.data.id), eq(notificacoes.usuarioId, admin.id)))
  return ok('Notificação marcada como não lida.')
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const admin = await requireAdmin()
  await db
    .update(notificacoes)
    .set({ lida: true })
    .where(and(eq(notificacoes.usuarioId, admin.id), eq(notificacoes.lida, false)))
  return ok('Todas as notificações foram marcadas como lidas.')
}

export async function deleteNotification(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  const admin = await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .delete(notificacoes)
    .where(and(eq(notificacoes.id, parsed.data.id), eq(notificacoes.usuarioId, admin.id)))
  return ok('Notificação eliminada.')
}

const pushSchema = z.object({
  titulo: z.string().trim().min(3, 'Indique um título.').max(90),
  mensagem: z.string().trim().min(5, 'Escreva a mensagem.').max(500),
  destino: z.enum(['TODOS', 'ADMINS', 'CREDORES', 'DEVEDORES', 'UTILIZADOR']),
  usuarioId: z.string().optional().default(''),
})

export async function createNotification(input: z.infer<typeof pushSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = pushSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { titulo, mensagem, destino, usuarioId } = parsed.data

  let alvos: { id: string }[] = []
  if (destino === 'UTILIZADOR') {
    if (!usuarioId) return fail('Selecione o utilizador destinatário.')
    alvos = await db.select({ id: user.id }).from(user).where(eq(user.id, usuarioId))
    if (alvos.length === 0) return fail('Utilizador não encontrado.')
  } else if (destino === 'TODOS') {
    alvos = await db.select({ id: user.id }).from(user)
  } else {
    const tipo = destino === 'ADMINS' ? 'ADMIN' : destino === 'CREDORES' ? 'CREDOR' : 'DEVEDOR'
    alvos = await db.select({ id: user.id }).from(user).where(eq(user.tipo, tipo))
  }

  if (alvos.length === 0) return fail('Não existem destinatários para este envio.')

  await db.insert(notificacoes).values(alvos.map((a) => ({ usuarioId: a.id, titulo, mensagem })))
  return ok(`Notificação enviada a ${alvos.length} ${alvos.length === 1 ? 'destinatário' : 'destinatários'}.`)
}

export async function deleteAllReadNotifications(): Promise<ActionResult> {
  const admin = await requireAdmin()
  const lidas = await db
    .select({ id: notificacoes.id })
    .from(notificacoes)
    .where(and(eq(notificacoes.usuarioId, admin.id), eq(notificacoes.lida, true)))
  if (lidas.length === 0) return ok('Não existem notificações lidas para eliminar.')
  await db.delete(notificacoes).where(
    inArray(
      notificacoes.id,
      lidas.map((l) => l.id),
    ),
  )
  return ok(`${lidas.length} ${lidas.length === 1 ? 'notificação eliminada' : 'notificações eliminadas'}.`)
}
