'use server'

import { z } from 'zod'
import { asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  contratoEmprestimo,
  pagamento,
  parcelasEmprestimo,
  participantesEmprestimo,
  user,
} from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { registerInstallmentPayment } from '@/lib/loan-payment'
import { ok, fail, firstIssue, notify } from '@/lib/action-utils'
import { CONTRATO_STATUS } from '@/lib/status'
import type { ActionResult } from '@/components/action-button'

const statusSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(CONTRATO_STATUS as [string, ...string[]]),
})

const CONTRATO_LABEL: Record<string, string> = {
  ATIVO: 'ativo',
  EM_ATRASO: 'em atraso',
  CONCLUIDO: 'concluído',
  CANCELADO: 'cancelado',
  INCOBRAVEL: 'incobrável',
}

export async function updateContractStatus(input: z.infer<typeof statusSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { id, status } = parsed.data

  const [contrato] = await db.select().from(contratoEmprestimo).where(eq(contratoEmprestimo.id, id))
  if (!contrato) return fail('Contrato não encontrado.')
  if (contrato.status === status) return ok('O contrato já se encontra nesse estado.')

  await db.transaction(async (tx) => {
    await tx.update(contratoEmprestimo).set({ status }).where(eq(contratoEmprestimo.id, id))
    await notify(
      tx,
      contrato.usuarioSolicitanteId,
      'Estado do contrato atualizado',
      `O contrato ${contrato.numeroContrato} passou para o estado ${CONTRATO_LABEL[status] ?? status}.`,
    )
  })

  return ok(`Contrato marcado como ${CONTRATO_LABEL[status] ?? status}.`)
}

const paymentSchema = z.object({
  contratoId: z.coerce.number().int().positive(),
  parcelaId: z.coerce.number().int().positive(),
  valor: z.coerce.number().positive('O valor do pagamento deve ser superior a zero.'),
  metodo: z.enum(['TRANSFERENCIA', 'MULTICAIXA', 'EXPRESS', 'DINHEIRO', 'CHEQUE']),
  referencia: z.string().trim().max(60).optional().default(''),
})

export async function registarPagamento(input: z.infer<typeof paymentSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = paymentSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data

  const [contrato] = await db.select().from(contratoEmprestimo).where(eq(contratoEmprestimo.id, data.contratoId))
  if (!contrato) return fail('Contrato não encontrado.')

  return registerInstallmentPayment({
    contrato,
    parcelaId: data.parcelaId,
    valor: data.valor,
    metodo: data.metodo,
    referencia: data.referencia || `ADM-${Date.now()}`,
  })
}

export type ContractDetail = {
  parcelas: {
    id: number
    numero: number
    principal: number
    juros: number
    multa: number
    pago: number
    vencimento: string
    status: string
  }[]
  participantes: {
    id: number
    nome: string
    sobrenome: string
    email: string
    contribuido: number
    receber: number
    percentual: number
    status: string
  }[]
  pagamentos: {
    id: number
    valor: number
    metodo: string
    referencia: string | null
    data: string
    status: string
    parcela: number | null
  }[]
}

export async function getContractDetail(contratoId: number): Promise<ContractDetail | null> {
  await requireAdmin()
  const parsed = z.coerce.number().int().positive().safeParse(contratoId)
  if (!parsed.success) return null
  const id = parsed.data

  const [parcelas, partes, pags] = await Promise.all([
    db
      .select()
      .from(parcelasEmprestimo)
      .where(eq(parcelasEmprestimo.contratoEmprestimoId, id))
      .orderBy(asc(parcelasEmprestimo.numeroParcelas)),
    db
      .select({
        id: participantesEmprestimo.id,
        nome: user.name,
        sobrenome: user.sobrenome,
        email: user.email,
        contribuido: participantesEmprestimo.valorContribuido,
        receber: participantesEmprestimo.valorReceber,
        percentual: participantesEmprestimo.percentualParticipacao,
        status: participantesEmprestimo.status,
      })
      .from(participantesEmprestimo)
      .innerJoin(user, eq(user.id, participantesEmprestimo.usuarioCredor))
      .where(eq(participantesEmprestimo.contratoEmprestimoId, id)),
    db
      .select({
        id: pagamento.id,
        valor: pagamento.valor,
        metodo: pagamento.metodoPagamento,
        referencia: pagamento.referencia,
        data: pagamento.dataPagamento,
        status: pagamento.status,
        parcela: parcelasEmprestimo.numeroParcelas,
      })
      .from(pagamento)
      .leftJoin(parcelasEmprestimo, eq(parcelasEmprestimo.id, pagamento.parcelaId))
      .where(eq(pagamento.contratoEmprestimoId, id))
      .orderBy(desc(pagamento.dataPagamento))
      .limit(12),
  ])

  return {
    parcelas: parcelas.map((p) => ({
      id: p.id,
      numero: p.numeroParcelas,
      principal: Number(p.valorPrincipal),
      juros: Number(p.valorJuros),
      multa: Number(p.valorMulta),
      pago: Number(p.valorPago),
      vencimento: p.dataVencimento.toISOString(),
      status: p.status,
    })),
    participantes: partes.map((p) => ({
      id: p.id,
      nome: p.nome,
      sobrenome: p.sobrenome,
      email: p.email,
      contribuido: Number(p.contribuido),
      receber: Number(p.receber),
      percentual: Number(p.percentual),
      status: p.status,
    })),
    pagamentos: pags.map((p) => ({
      id: p.id,
      valor: Number(p.valor),
      metodo: p.metodo,
      referencia: p.referencia,
      data: p.data.toISOString(),
      status: p.status,
      parcela: p.parcela,
    })),
  }
}
