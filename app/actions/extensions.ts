'use server'

import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { contratoEmprestimo, pedidoExtensaoPagamento, parcelasEmprestimo, penalizacao } from '@/lib/db/schema'
import { requireCredor, requireDevedor } from '@/lib/session'
import { fail, firstIssue, notify, notifyAdmins, ok, today } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

const requestSchema = z.object({
  parcelaId: z.coerce.number().int().positive(),
  dataSolicitada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  motivo: z.string().trim().min(10).max(1000),
})

export async function requestPaymentExtension(input: z.infer<typeof requestSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = requestSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data
  const requested = new Date(`${data.dataSolicitada}T00:00:00.000Z`)
  if (Number.isNaN(requested.getTime()) || requested.toISOString().slice(0, 10) !== data.dataSolicitada || data.dataSolicitada <= today()) {
    return fail('Escolha uma nova data de pagamento futura.')
  }

  const [row] = await db.select({ parcela: parcelasEmprestimo, contrato: contratoEmprestimo })
    .from(parcelasEmprestimo)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(eq(parcelasEmprestimo.id, data.parcelaId))
  if (!row || row.contrato.usuarioSolicitanteId !== me.id) return fail('Prestação não encontrada.')
  if (row.parcela.status === 'PAGA' || new Date(row.parcela.dataVencimento).toISOString().slice(0, 10) > today()) {
    return fail('O pedido de extensão fica disponível na data de vencimento da prestação.')
  }
  if (data.dataSolicitada <= new Date(row.parcela.dataVencimento).toISOString().slice(0, 10)) {
    return fail('A nova data tem de ser posterior ao vencimento actual.')
  }
  const [pending] = await db.select({ id: pedidoExtensaoPagamento.id }).from(pedidoExtensaoPagamento)
    .where(and(eq(pedidoExtensaoPagamento.parcelaId, data.parcelaId), eq(pedidoExtensaoPagamento.estado, 'PENDENTE')))
  if (pending) return fail('Já existe um pedido de extensão à espera da resposta do credor.')

  await db.transaction(async (tx) => {
    await tx.insert(pedidoExtensaoPagamento).values({
      contratoId: row.contrato.id,
      parcelaId: row.parcela.id,
      devedorId: me.id,
      credorId: row.contrato.usuarioDinhId,
      dataSolicitada: data.dataSolicitada,
      motivo: data.motivo,
      estado: 'PENDENTE',
    })
    await notify(tx, row.contrato.usuarioDinhId, 'Pedido para estender vencimento',
      `${me.name} ${me.sobrenome} pediu para estender a prestação ${row.parcela.numeroParcelas} do contrato ${row.contrato.numeroContrato} até ${data.dataSolicitada}.`)
    await notifyAdmins(tx, 'Pedido de extensão de pagamento',
      `O devedor pediu ao credor uma extensão para a prestação ${row.parcela.numeroParcelas} do contrato ${row.contrato.numeroContrato}.`)
  })
  return ok('Pedido enviado ao credor para decisão.')
}

const decisionSchema = z.object({ id: z.coerce.number().int().positive(), aceitar: z.boolean(), resposta: z.string().trim().min(5).max(1000) })

export async function decidePaymentExtension(input: z.infer<typeof decisionSchema>): Promise<ActionResult> {
  const me = await requireCredor()
  const parsed = decisionSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data
  const [request] = await db.select().from(pedidoExtensaoPagamento).where(eq(pedidoExtensaoPagamento.id, data.id))
  if (!request || request.credorId !== me.id) return fail('Pedido de extensão não encontrado.')
  if (request.estado !== 'PENDENTE') return fail('Este pedido já foi respondido.')
  if (data.aceitar && request.dataSolicitada <= today()) return fail('A data solicitada já passou. Peça ao devedor uma nova data.')

  await db.transaction(async (tx) => {
    await tx.update(pedidoExtensaoPagamento).set({
      estado: data.aceitar ? 'ACEITE' : 'RECUSADA',
      resposta: data.resposta,
      resolvidoEm: new Date(),
    }).where(eq(pedidoExtensaoPagamento.id, request.id))
    if (data.aceitar) {
      const [parcela] = await tx.select({ status: parcelasEmprestimo.status }).from(parcelasEmprestimo).where(eq(parcelasEmprestimo.id, request.parcelaId))
      await tx.update(parcelasEmprestimo).set({
        dataVencimento: new Date(`${request.dataSolicitada}T12:00:00.000Z`),
        status: parcela?.status === 'PARCIAL' ? 'PARCIAL' : 'PENDENTE',
      }).where(eq(parcelasEmprestimo.id, request.parcelaId))
      const remainingOverdue = await tx.select({ id: parcelasEmprestimo.id }).from(parcelasEmprestimo)
        .where(and(eq(parcelasEmprestimo.contratoEmprestimoId, request.contratoId), eq(parcelasEmprestimo.status, 'VENCIDA')))
      if (remainingOverdue.length === 0) await tx.update(contratoEmprestimo).set({ status: 'ATIVO' }).where(eq(contratoEmprestimo.id, request.contratoId))
    } else {
      await tx.insert(penalizacao).values({
        usuarioId: request.devedorId,
        tipo: 'ADVERTENCIA',
        motivo: `Pedido de extensão recusado pelo credor. ${data.resposta}`,
        dataInicio: today(),
        dataFim: null,
        status: 'ATIVA',
      })
    }
    await notify(tx, request.devedorId, data.aceitar ? 'Extensão de pagamento aceite' : 'Extensão de pagamento recusada',
      data.aceitar
        ? `O credor aceitou a nova data ${request.dataSolicitada} para a prestação. ${data.resposta}`
        : `O credor recusou a extensão pedida. Foi registada uma advertência na conta. ${data.resposta}`)
    await notifyAdmins(tx, 'Pedido de extensão decidido',
      `O credor ${me.name} ${me.sobrenome} ${data.aceitar ? 'aceitou' : 'recusou'} a extensão do contrato ${request.contratoId}.`)
  })
  return ok(data.aceitar ? 'Nova data aplicada ao vencimento.' : 'Pedido recusado e advertência registada.')
}
