import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { notificacoes, user } from '@/lib/db/schema'
import type { ActionResult } from '@/components/action-button'

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export function ok(message?: string): ActionResult {
  return { ok: true, message }
}

export function fail(error: string): ActionResult {
  return { ok: false, error }
}

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0]
  if (!issue) return 'Dados inválidos.'
  const labels: Record<string, string> = {
    valorSolicitado: 'Montante', valorOferecido: 'Valor oferecido', quantidadeParcelas: 'Prestações',
    dataLimite: 'Prazo para propostas', dataPrimeiraPrestacao: 'Primeira prestação',
    finalidade: 'Finalidade', descricao: 'Descrição', motivo: 'Motivo', resposta: 'Resposta',
    taxaJuros: 'Taxa de juros', dataSolicitada: 'Data solicitada',
  }
  const field = labels[String(issue.path[0] ?? '')]
  let message = issue.message
  if (/^Invalid input: expected /.test(message)) message = 'Introduza um valor válido.'
  else if (/^Invalid (email|format|string)/i.test(message)) message = 'Respeite o formato indicado.'
  else if (/^Too small:/i.test(message)) message = 'O valor é inferior ao mínimo permitido.'
  else if (/^Too big:/i.test(message)) message = 'O valor excede o máximo permitido.'
  return field ? field + ' — ' + message : message
}

export async function notify(
  client: Tx | typeof db,
  usuarioId: string,
  titulo: string,
  mensagem: string,
) {
  await client.insert(notificacoes).values({ usuarioId, titulo, mensagem })
}

export async function notifyAdmins(client: Tx | typeof db, titulo: string, mensagem: string) {
  const admins = await client.select({ id: user.id }).from(user).where(eq(user.tipo, 'ADMIN'))
  for (const admin of admins) await notify(client, admin.id, titulo, mensagem)
}

export function today() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Luanda',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export const money = z.coerce
  .number({ error: 'Introduza um valor numérico.' })
  .finite('Valor inválido.')
  .nonnegative('O valor não pode ser negativo.')
