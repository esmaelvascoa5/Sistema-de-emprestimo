'use server'

import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pedidoEmprestimo, propostaEmprestimo } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { createContractFromProposal, LoanStateConflict } from '@/lib/loan-contract'
import { ok, fail, firstIssue, notify } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const idSchema = z.object({ id: z.coerce.number().int().positive() })

export async function rejectProposal(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [prop] = await db.select().from(propostaEmprestimo).where(eq(propostaEmprestimo.id, parsed.data.id))
  if (!prop) return fail('Proposta não encontrada.')
  if (prop.status !== 'PENDENTE') return fail('Apenas propostas pendentes podem ser recusadas.')

  await db.transaction(async (tx) => {
    await tx.update(propostaEmprestimo).set({ status: 'RECUSADA' }).where(eq(propostaEmprestimo.id, prop.id))
    await notify(
      tx,
      prop.usuarioDadorId,
      'Proposta recusada',
      `A sua proposta para o pedido n.º ${prop.pedidoEmprestimoId} não foi aceite pela administração.`,
    )
  })
  return ok('Proposta recusada.')
}

export async function acceptProposal(input: z.infer<typeof idSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = idSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [prop] = await db.select().from(propostaEmprestimo).where(eq(propostaEmprestimo.id, parsed.data.id))
  if (!prop) return fail('Proposta não encontrada.')
  if (prop.status !== 'PENDENTE') return fail('Apenas propostas pendentes podem ser aceites.')

  const [pedido] = await db.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, prop.pedidoEmprestimoId))
  if (!pedido) return fail('Pedido associado não encontrado.')
  if (pedido.status === 'APROVADO' || pedido.status === 'CANCELADO' || pedido.status === 'REJEITADO') {
    return fail('O pedido associado já não admite novas propostas.')
  }

  const contract = await createContractFromProposal(prop, pedido).catch((error: unknown) => {
    if (error instanceof LoanStateConflict) return null
    throw error
  })
  if (!contract) return fail('O pedido e a proposta devem estar pendentes e o devedor deve estar elegível.')
  const { numeroContrato, valorParcela, n } = contract

  return ok(`Contrato ${numeroContrato} criado com ${n} ${n === 1 ? 'parcela' : 'parcelas'} de ${valorParcela.toLocaleString('pt-PT')} Kz.`)
}
