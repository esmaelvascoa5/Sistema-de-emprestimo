'use server'

import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { banco, contaBancaria, contratoEmprestimo, participantesEmprestimo, user } from '@/lib/db/schema'
import { requireCredor } from '@/lib/session'
import { ibanFromAngolanNba } from '@/lib/angolan-iban'

const contractId = z.coerce.number().int().positive()
const normalizeIban = (value: string) => value.replace(/\s/g, '').toUpperCase()

export async function getBorrowerTransferAccounts(input: { contratoId: number }) {
  const me = await requireCredor()
  const parsed = contractId.safeParse(input.contratoId)
  if (!parsed.success) return { ok: false as const, error: 'Contrato inválido.' }
  const [contract] = await db.select({ borrowerId: contratoEmprestimo.usuarioSolicitanteId })
    .from(contratoEmprestimo)
    .innerJoin(participantesEmprestimo, and(
      eq(participantesEmprestimo.contratoEmprestimoId, contratoEmprestimo.id),
      eq(participantesEmprestimo.usuarioCredor, me.id),
    ))
    .where(eq(contratoEmprestimo.id, parsed.data)).limit(1)
  if (!contract) return { ok: false as const, error: 'Contrato não encontrado.' }

  const rows = await db.select({
    id: contaBancaria.id, iban: contaBancaria.iban,
    banco: banco.nome, nome: user.name, sobrenome: user.sobrenome,
  }).from(contaBancaria)
    .innerJoin(banco, eq(banco.id, contaBancaria.bancoId))
    .innerJoin(user, eq(user.id, contaBancaria.usuarioId))
    .where(and(eq(contaBancaria.usuarioId, contract.borrowerId), eq(contaBancaria.status, 'ATIVA'), eq(contaBancaria.simulada, false), eq(banco.status, 'ATIVO')))
  return { ok: true as const, accounts: rows.filter((row) => Boolean(row.iban)).map((row) => ({
    id: row.id, iban: normalizeIban(row.iban!),
    banco: row.banco, titular: `${row.nome} ${row.sobrenome}`.trim(),
  })) }
}

export async function verifyBorrowerTransferIban(input: { contratoId: number; iban: string }) {
  const iban = normalizeIban(input.iban)
  if (!/^AO\d{23}$/.test(iban)) return { ok: false as const, error: 'Indique um IBAN angolano com 25 caracteres.' }
  if (ibanFromAngolanNba(iban.slice(4)) !== iban) return { ok: false as const, error: 'Os dígitos de controlo do IBAN não correspondem.' }
  const result = await getBorrowerTransferAccounts({ contratoId: input.contratoId })
  if (!result.ok) return result
  const account = result.accounts.find((row) => row.iban === iban)
  if (!account) return { ok: false as const, error: 'O IBAN não corresponde a uma conta ativa do devedor neste contrato.' }
  return { ok: true as const, account }
}
