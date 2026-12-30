'use server'

import { z } from 'zod'
import { and, eq, isNotNull, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { condicoesEmprestimo, pedidoEmprestimo } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { ok, fail, firstIssue, notify, today } from '@/lib/action-utils'
import { PEDIDO_STATUS } from '@/lib/status'
import type { ActionResult } from '@/components/action-button'
import { estimateSimpleLoan } from '@/lib/loan-calculator'

const schema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(PEDIDO_STATUS as [string, ...string[]]),
})

const LABELS: Record<string, string> = {
  PENDENTE: 'pendente',
  EM_ANALISE: 'em análise',
  APROVADO: 'aprovado',
  REJEITADO: 'rejeitado',
  EXPIRADO: 'expirado',
  CANCELADO: 'cancelado',
}

export async function updateRequestStatus(input: z.infer<typeof schema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = schema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { id, status } = parsed.data

  const [pedido] = await db.select().from(pedidoEmprestimo).where(eq(pedidoEmprestimo.id, id))
  if (!pedido) return fail('Pedido não encontrado.')
  if (pedido.status === status) return ok('O pedido já se encontra nesse estado.')

  await db.transaction(async (tx) => {
    await tx.update(pedidoEmprestimo).set({ status }).where(eq(pedidoEmprestimo.id, id))

    // Approving a request without negotiated terms generates the standard conditions.
    if (status === 'APROVADO') {
      const [cond] = await tx
        .select({ id: condicoesEmprestimo.id })
        .from(condicoesEmprestimo)
        .where(eq(condicoesEmprestimo.pedidoEmprestimoId, id))
      if (!cond) {
        const n = pedido.quantidadeParcelas
        const taxa = Number(pedido.taxaJuros)
        const valor = Number(pedido.valorSolicitado)
        const { installment: parcela } = estimateSimpleLoan(valor, taxa, n)
        const inicio = new Date()
        inicio.setDate(inicio.getDate() + 30)
        const venc = new Date(inicio)
        venc.setMonth(venc.getMonth() + n)
        await tx.insert(condicoesEmprestimo).values({
          pedidoEmprestimoId: id,
          valorPrincipal: String(valor),
          taxaJuros: String(taxa),
          tipoJuros: 'SIMPLES',
          quantidadeParcelas: n,
          periodicidade: 'MENSAL',
          valorParcela: String(parcela),
          dataInicio: inicio.toISOString().slice(0, 10),
          dataVencimento: venc.toISOString().slice(0, 10),
          multaAtraso: String(Math.round(valor * 0.02 * 100) / 100),
          taxaAtraso: '0.5',
          metodoPagamento: 'TRANSFERENCIA',
        })
      }
    }

    await notify(
      tx,
      pedido.usuarioSolicitanteId,
      'Atualização do seu pedido',
      `O seu pedido de empréstimo n.º ${pedido.id} passou para o estado ${LABELS[status] ?? status}.`,
    )
  })

  return ok(`Pedido marcado como ${LABELS[status] ?? status}.`)
}

const noteSchema = z.object({
  id: z.coerce.number().int().positive(),
  descricao: z.string().trim().max(500).optional(),
})

export async function updateRequestDescription(input: z.infer<typeof noteSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = noteSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  await db
    .update(pedidoEmprestimo)
    .set({ descricao: parsed.data.descricao || null })
    .where(eq(pedidoEmprestimo.id, parsed.data.id))
  return ok('Nota interna guardada.')
}

export async function expireStaleRequests(): Promise<ActionResult> {
  await requireAdmin()
  const limite = today()
  const stale = await db
    .select({ id: pedidoEmprestimo.id, usuarioSolicitanteId: pedidoEmprestimo.usuarioSolicitanteId })
    .from(pedidoEmprestimo)
    .where(
      and(
        eq(pedidoEmprestimo.status, 'PENDENTE'),
        isNotNull(pedidoEmprestimo.dataLimite),
        lt(pedidoEmprestimo.dataLimite, limite),
      ),
    )

  if (stale.length === 0) return ok('Não existem pedidos pendentes fora do prazo.')

  await db.transaction(async (tx) => {
    for (const p of stale) {
      await tx.update(pedidoEmprestimo).set({ status: 'EXPIRADO' }).where(eq(pedidoEmprestimo.id, p.id))
      await notify(
        tx,
        p.usuarioSolicitanteId,
        'Pedido expirado',
        `O pedido de empréstimo n.º ${p.id} expirou sem proposta aceite.`,
      )
    }
  })

  return ok(`${stale.length} ${stale.length === 1 ? 'pedido expirado' : 'pedidos expirados'} automaticamente.`)
}
