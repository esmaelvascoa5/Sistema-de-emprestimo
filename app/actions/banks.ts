'use server'

import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { banco, contaBancaria } from '@/lib/db/schema'
import { requireAdmin, requireUser } from '@/lib/session'
import { ok, fail, firstIssue } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const bankSchema = z.object({
  nome: z.string().trim().min(3, 'Indique o nome completo do banco.').max(120),
  sigla: z.string().trim().min(2, 'Indique a sigla.').max(10).toUpperCase(),
})

export async function createBank(input: z.infer<typeof bankSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = bankSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [dup] = await db.select({ id: banco.id }).from(banco).where(eq(banco.sigla, parsed.data.sigla))
  if (dup) return fail('Já existe um banco com essa sigla.')
  await db.insert(banco).values({ nome: parsed.data.nome, sigla: parsed.data.sigla, status: 'ATIVO' })
  return ok('Banco registado.')
}

const updateBankSchema = bankSchema.extend({
  id: z.coerce.number().int().positive(),
})

export async function updateBank(input: z.infer<typeof updateBankSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = updateBankSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { id, nome, sigla } = parsed.data
  const [bank] = await db.select({ id: banco.id }).from(banco).where(eq(banco.id, id))
  if (!bank) return fail('Banco não encontrado.')
  await db.update(banco).set({ nome, sigla }).where(eq(banco.id, id))
  return ok('Banco atualizado.')
}

const idSchema = z.object({ id: z.coerce.number().int().positive() })

export async function toggleBankStatus(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [bank] = await db.select().from(banco).where(eq(banco.id, parsed.data.id))
  if (!bank) return fail('Banco não encontrado.')
  const novo = bank.status === 'ATIVO' ? 'INATIVO' : 'ATIVO'
  await db.update(banco).set({ status: novo }).where(eq(banco.id, bank.id))
  return ok(novo === 'ATIVO' ? 'Banco reativado.' : 'Banco desativado.')
}

const accountSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  usuarioId: z.string().min(1, 'Selecione o titular da conta.').optional(),
  bancoId: z.coerce.number().int().positive('Selecione o banco.'),
  numeroConta: z.string().trim().min(4, 'Indique o número de conta.').max(40),
  iban: z.string().trim().toUpperCase().max(40).optional().default(''),
  express: z.string().trim().max(40).optional().default(''),
  tipo: z.enum(['CORRENTE', 'POUPANCA', 'SALARIO']),
})

export async function createAccount(input: z.infer<typeof accountSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = accountSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  const [selectedBank] = await db.select({ id: banco.id }).from(banco).where(and(eq(banco.id, d.bancoId), eq(banco.status, 'ATIVO')))
  if (!selectedBank) return fail('O banco selecionado não está ativo.')
  if (d.id) {
    const [existing] = await db.select({ id: contaBancaria.id }).from(contaBancaria).where(eq(contaBancaria.id, d.id))
    if (!existing) return fail('Conta bancária não encontrada.')
    await db.update(contaBancaria).set({ bancoId: d.bancoId, numeroConta: d.numeroConta, iban: d.iban.replaceAll(' ', '') || null, express: d.express.replace(/[^+\d]/g, '') || null, tipo: d.tipo }).where(eq(contaBancaria.id, d.id))
    return ok('Dados bancários actualizados.')
  }
  if (!d.usuarioId) return fail('Selecione o titular da conta.')
  await db.insert(contaBancaria).values({
    usuarioId: d.usuarioId,
    bancoId: d.bancoId,
    numeroConta: d.numeroConta,
    iban: d.iban.replaceAll(' ', '') || null,
    express: d.express.replace(/[^+\d]/g, '') || null,
    tipo: d.tipo,
    status: 'ATIVA',
  })
  return ok('Conta bancária registada.')
}

const updateAccountSchema = accountSchema.omit({ usuarioId: true }).extend({ id: z.coerce.number().int().positive() })

export async function updateBankAccount(input: z.infer<typeof updateAccountSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = updateAccountSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  const [existing] = await db.select({ id: contaBancaria.id }).from(contaBancaria).where(eq(contaBancaria.id, d.id))
  if (!existing) return fail('Conta bancária não encontrada.')
  const [selectedBank] = await db.select({ id: banco.id }).from(banco).where(and(eq(banco.id, d.bancoId), eq(banco.status, 'ATIVO')))
  if (!selectedBank) return fail('O banco selecionado não está activo.')
  await db.update(contaBancaria).set({
    bancoId: d.bancoId,
    numeroConta: d.numeroConta,
    iban: d.iban.replaceAll(' ', '') || null,
    express: d.express.replace(/[^+\d]/g, '') || null,
    tipo: d.tipo,
  }).where(eq(contaBancaria.id, d.id))
  return ok('Dados bancários actualizados.')
}

const ownAccountSchema = z.object({
  bancoId: z.coerce.number().int().positive('Selecione o banco.'),
  numeroConta: z.string().trim().min(4, 'Indique o número da conta.').max(40),
  iban: z.string().trim().toUpperCase().max(40).optional().default(''),
  express: z.string().trim().max(40).optional().default(''),
  tipo: z.enum(['CORRENTE', 'POUPANCA', 'SALARIO']),
})

export async function createOwnBankAccount(input: z.infer<typeof ownAccountSchema>): Promise<ActionResult> {
  const me = await requireUser()
  if (me.tipo !== 'DEVEDOR' && me.tipo !== 'CREDOR') return fail('Este perfil não pode registar contas bancárias.')
  const parsed = ownAccountSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data
  const iban = data.iban.replaceAll(' ', '')
  const express = data.express.replace(/[^+\d]/g, '')

  const [selectedBank] = await db
    .select({ id: banco.id })
    .from(banco)
    .where(and(eq(banco.id, data.bancoId), eq(banco.status, 'ATIVO')))
  if (!selectedBank) return fail('O banco selecionado não está ativo.')

  if (iban) {
    const [existing] = await db.select({ id: contaBancaria.id }).from(contaBancaria).where(eq(contaBancaria.iban, iban))
    if (existing) return fail('Este IBAN já está associado a uma conta na plataforma.')
  }

  await db.insert(contaBancaria).values({
    usuarioId: me.id,
    bancoId: data.bancoId,
    numeroConta: data.numeroConta,
    iban: iban || null,
    express: express || null,
    tipo: data.tipo,
    status: 'ATIVA',
  })
  return ok('Conta bancária registada.')
}

export async function toggleAccountStatus(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [acc] = await db.select().from(contaBancaria).where(eq(contaBancaria.id, parsed.data.id))
  if (!acc) return fail('Conta bancária não encontrada.')
  if (acc.simulada) return fail('Uma conta simulada não pode ser ativada para pagamentos reais.')
  const novo = acc.status === 'ATIVA' ? 'SUSPENSA' : 'ATIVA'
  await db.update(contaBancaria).set({ status: novo }).where(eq(contaBancaria.id, acc.id))
  return ok(novo === 'ATIVA' ? 'Conta reativada.' : 'Conta suspensa.')
}
