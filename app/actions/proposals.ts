'use server'

import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pedidoEmprestimo, propostaEmprestimo } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { createContractFromProposal, ProposalAlreadyResolvedError } from '@/lib/loan-contract'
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

  const rejected = await db.transaction(async (tx) => {
    const [claim] = await tx
      .update(propostaEmprestimo)
      .set({ status: 'RECUSADA' })
      .where(and(eq(propostaEmprestimo.id, prop.id), eq(propostaEmprestimo.status, 'PENDENTE')))
    if (claim.affectedRows === 0) return false

    await notify(
      tx,
      prop.usuarioDadorId,
      'Proposta recusada',
      `A sua proposta para o pedido n.º ${prop.pedidoEmprestimoId} não foi aceite pela administração.`,
    )
    return true
  })
  if (!rejected) return fail('Apenas propostas pendentes podem ser recusadas.')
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

  try {
    const { numeroContrato, valorParcela, n } = await createContractFromProposal(prop, pedido)
    return ok(`Contrato ${numeroContrato} criado com ${n} ${n === 1 ? 'parcela' : 'parcelas'} de ${valorParcela.toLocaleString('pt-PT')} Kz.`)
  } catch (error) {
    if (error instanceof ProposalAlreadyResolvedError) return fail(error.message)
    console.error('[proposals] Falha ao aceitar proposta:', error)
    return fail('Não foi possível aceitar a proposta. Tente novamente.')
  }
}
