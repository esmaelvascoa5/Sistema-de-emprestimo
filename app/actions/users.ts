'use server'

import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { and, eq, ne } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { db } from '@/lib/db'
import {
  account,
  contratoEmprestimo,
  documento,
  municipios,
  pedidoEmprestimo,
  session,
  user,
} from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { ok, fail, firstIssue, notify } from '@/lib/action-utils'
import { USER_STATUS, USER_TIPOS } from '@/lib/status'
import type { ActionResult } from '@/components/action-button'

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome próprio.').max(60),
  sobrenome: z.string().trim().min(2, 'Indique o sobrenome.').max(90),
  email: z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.')),
  telefone: z.string().trim().max(30).optional().default(''),
  nif: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{9}[A-Z]{2}\d{3}$/, 'O NIF deve ter 14 caracteres: 9 dígitos, 2 letras e 3 dígitos (ex.: 007410994LA046).')
    .or(z.literal(''))
    .optional()
    .default(''),
  tipo: z.enum(USER_TIPOS as [string, ...string[]]),
  municipio_id: z.coerce.number().int().positive('Selecione o município.'),
  password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.').max(72),
})

export async function createUser(input: z.infer<typeof createUserSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = createUserSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, data.email))
  if (existing) return fail('Já existe uma conta com esse e-mail.')

  const id = `usr_${randomUUID().replaceAll('-', '').slice(0, 16)}`
  const passwordHash = await hashPassword(data.password)

  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id,
      name: data.name,
      sobrenome: data.sobrenome,
      email: data.email,
      emailVerified: true,
      telefone: data.telefone || null,
      nif: data.nif || null,
      tipo: data.tipo,
      status: data.tipo === 'ADMIN' ? 'ATIVO' : 'PENDENTE',
      municipio_id: data.municipio_id,
    })
    await tx.insert(account).values({
      id: `acc_${randomUUID().replaceAll('-', '')}`,
      accountId: id,
      providerId: 'credential',
      userId: id,
      password: passwordHash,
    })
  })

  return ok(`Conta criada para ${data.email}.`)
}

const statusSchema = z.object({
  userId: z.string().min(1),
  status: z.enum(USER_STATUS as [string, ...string[]]),
})

const editUserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(2, 'Indique o nome próprio.').max(60),
  sobrenome: z.string().trim().min(2, 'Indique o sobrenome.').max(90),
  email: z.email('E-mail inválido.').transform((value) => value.trim().toLowerCase()),
  telefone: z.string().trim().max(30).optional().default(''),
  nif: z.string().trim().toUpperCase().regex(/^\d{9}[A-Z]{2}\d{3}$/, 'NIF inválido.').or(z.literal('')).optional().default(''),
  municipioId: z.coerce.number().int().positive('Selecione o município.'),
})

export async function updateUserDetails(input: z.infer<typeof editUserSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = editUserSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data
  const [target] = await db.select({ tipo: user.tipo }).from(user).where(eq(user.id, data.userId))
  if (!target) return fail('Utilizador não encontrado.')
  if (target.tipo !== 'DEVEDOR' && target.tipo !== 'CREDOR') return fail('Esta edição está disponível para contas de devedor e credor.')
  const [duplicate] = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, data.email), ne(user.id, data.userId)))
  if (duplicate) return fail('Este e-mail já está associado a outra conta.')
  const [municipio] = await db.select({ id: municipios.id }).from(municipios).where(eq(municipios.id, data.municipioId))
  if (!municipio) return fail('O município selecionado não existe.')

  await db.transaction(async (tx) => {
    await tx.update(user).set({
      name: data.name,
      sobrenome: data.sobrenome,
      email: data.email,
      telefone: data.telefone || null,
      nif: data.nif || null,
      municipio_id: data.municipioId,
      updatedAt: new Date(),
    }).where(eq(user.id, data.userId))
    await tx.delete(session).where(eq(session.userId, data.userId))
  })
  return ok('Dados da conta atualizados. O utilizador terá de iniciar sessão novamente.')
}

export async function updateUserStatus(input: z.infer<typeof statusSchema>): Promise<ActionResult> {
  const admin = await requireAdmin()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { userId, status } = parsed.data
  if (userId === admin.id) return fail('Não pode alterar o estado da sua própria conta.')

  if (status === 'ATIVO') {
    const kycRows = await db
      .select({ id: documento.id, status: documento.status })
      .from(documento)
      .where(eq(documento.usuarioId, userId))
    if (!kycRows.some((item) => item.status === 'VALIDADO')) {
      return fail('Valide primeiro um documento KYC deste utilizador.')
    }
  }

  await db.update(user).set({ status, updatedAt: new Date() }).where(eq(user.id, userId))

  if (status === 'BLOQUEADO' || status === 'SUSPENSO') {
    await db.delete(session).where(eq(session.userId, userId))
  } else if (status === 'ATIVO') {
    await notify(db, userId, 'Conta reativada', 'A sua conta foi reativada pela administração. Já pode iniciar sessão.')
  }

  return ok('Estado do utilizador atualizado.')
}

const tipoSchema = z.object({
  userId: z.string().min(1),
  tipo: z.enum(USER_TIPOS as [string, ...string[]]),
})

export async function updateUserTipo(input: z.infer<typeof tipoSchema>): Promise<ActionResult> {
  const admin = await requireAdmin()
  const parsed = tipoSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  if (parsed.data.userId === admin.id) return fail('Não pode alterar o seu próprio perfil de acesso.')

  await db
    .update(user)
    .set({ tipo: parsed.data.tipo, updatedAt: new Date() })
    .where(eq(user.id, parsed.data.userId))
  await notify(
    db,
    parsed.data.userId,
    'Perfil atualizado',
    `O seu perfil na plataforma foi atualizado para ${parsed.data.tipo}.`,
  )
  return ok('Perfil do utilizador atualizado.')
}

const passwordSchema = z.object({
  userId: z.string().min(1),
  password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.').max(72),
})

export async function resetUserPassword(input: z.infer<typeof passwordSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = passwordSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const passwordHash = await hashPassword(parsed.data.password)
  const [acc] = await db
    .select({ id: account.id })
    .from(account)
    .where(eq(account.userId, parsed.data.userId))

  if (acc) {
    await db.update(account).set({ password: passwordHash }).where(eq(account.id, acc.id))
  } else {
    await db.insert(account).values({
      id: `acc_${randomUUID().replaceAll('-', '')}`,
      accountId: parsed.data.userId,
      providerId: 'credential',
      userId: parsed.data.userId,
      password: passwordHash,
    })
  }
  await db.delete(session).where(eq(session.userId, parsed.data.userId))
  return ok('Palavra-passe redefinida. As sessões abertas foram encerradas.')
}

export async function deleteUser(userId: string): Promise<ActionResult> {
  const admin = await requireAdmin()
  if (typeof userId !== 'string' || !userId) return fail('Utilizador inválido.')
  if (userId === admin.id) return fail('Não pode eliminar a sua própria conta.')

  const [target] = await db.select({ tipo: user.tipo }).from(user).where(eq(user.id, userId))
  if (!target) return fail('Utilizador não encontrado.')
  if (target.tipo === 'ADMIN') return fail('Contas administrativas não podem ser eliminadas. Bloqueie a conta.')

  const [pedido] = await db
    .select({ id: pedidoEmprestimo.id })
    .from(pedidoEmprestimo)
    .where(eq(pedidoEmprestimo.usuarioSolicitanteId, userId))
    .limit(1)
  const [contrato] = await db
    .select({ id: contratoEmprestimo.id })
    .from(contratoEmprestimo)
    .where(eq(contratoEmprestimo.usuarioSolicitanteId, userId))
    .limit(1)
  if (pedido || contrato) {
    return fail('Este utilizador tem histórico de crédito. Bloqueie a conta em vez de a eliminar.')
  }

  await db.transaction(async (tx) => {
    await tx.delete(session).where(eq(session.userId, userId))
    await tx.delete(account).where(eq(account.userId, userId))
    await tx.delete(user).where(eq(user.id, userId))
  })
  return ok('Utilizador eliminado.')
}
