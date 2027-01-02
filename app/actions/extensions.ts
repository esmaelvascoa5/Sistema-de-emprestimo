'use server'

import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { contratoEmprestimo, pedidoExtensaoPagamento as requests, parcelasEmprestimo as installments, penalizacao } from '@/lib/db/schema'
import { requireCredor, requireDevedor } from '@/lib/session'
import { fail, firstIssue, notify, notifyAdmins, ok, today } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'
import { extensionWarningReason } from '@/lib/extension-fee'
import { allocateAgreedBalance } from '@/lib/extension-agreement'

const requestSchema = z.object({
  parcelaId: z.coerce.number().int().positive(),
  dataSolicitada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha uma data válida.'),
  motivo: z.string().trim().min(10, 'Explique o motivo em pelo menos 10 caracteres.').max(1000, 'O motivo deve ter até 1000 caracteres.'),
})

function validDate(value: string) {
  const date = new Date(value + 'T00:00:00.000Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function balance(p: typeof installments.$inferSelect) {
  return Math.round((Number(p.valorPrincipal) + Number(p.valorJuros) + Number(p.valorMulta) - Number(p.valorPago)) * 100) / 100
}

export async function quotePaymentExtension(input: { parcelaId: number; dataSolicitada: string }) {
  const me = await requireDevedor()
  const parsed = requestSchema.pick({ parcelaId: true, dataSolicitada: true }).safeParse(input)
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) }
  const date = parsed.data.dataSolicitada
  if (!validDate(date) || date <= today()) return { ok: false as const, error: 'Escolha uma data futura válida.' }
  const [row] = await db.select({ parcela: installments, contrato: contratoEmprestimo }).from(installments)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, installments.contratoEmprestimoId))
    .where(eq(installments.id, parsed.data.parcelaId))
  if (!row || row.contrato.usuarioSolicitanteId !== me.id || row.parcela.status === 'PAGA' || balance(row.parcela) <= 0)
    return { ok: false as const, error: 'Prestação indisponível.' }
  const due = row.parcela.dataVencimento.toISOString().slice(0, 10)
  if (due > today() || date <= due) return { ok: false as const, error: 'A extensão está disponível no vencimento ou depois, para uma data posterior.' }
  return { ok: true as const, outstanding: balance(row.parcela), days: Math.round((Date.parse(date) - Date.parse(due)) / 86400000) }
}

export async function requestPaymentExtension(input: z.infer<typeof requestSchema>): Promise<ActionResult> {
  const me = await requireDevedor()
  const parsed = requestSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const data = parsed.data
  if (!validDate(data.dataSolicitada) || data.dataSolicitada <= today()) return fail('Escolha uma nova data futura válida.')
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(installments).where(eq(installments.id, data.parcelaId)).for('update')
    if (!p || p.status === 'PAGA' || balance(p) <= 0) return fail('Prestação indisponível.')
    const [contract] = await tx.select().from(contratoEmprestimo).where(eq(contratoEmprestimo.id, p.contratoEmprestimoId))
    if (!contract || contract.usuarioSolicitanteId !== me.id) return fail('Prestação não encontrada.')
    const due = p.dataVencimento.toISOString().slice(0, 10)
    if (due > today() || data.dataSolicitada <= due) return fail('A extensão só está disponível no vencimento ou depois, para uma data posterior.')
    const [pending] = await tx.select({ id: requests.id }).from(requests)
      .where(and(eq(requests.parcelaId, p.id), inArray(requests.estado, ['PENDENTE', 'AGUARDA_DEVEDOR', 'AGUARDA_CREDOR'])))
    if (pending) return fail('Já existe uma negociação de extensão em curso para esta prestação.')
    await tx.insert(requests).values({
      contratoId: contract.id, parcelaId: p.id, devedorId: me.id, credorId: contract.usuarioDinhId,
      dataSolicitada: data.dataSolicitada, motivo: data.motivo, valorEncargo: '0',
      valorTotal: String(balance(p)), estado: 'PENDENTE',
    })
    await notify(tx, contract.usuarioDinhId, 'Pedido de extensão', 'O devedor pediu uma nova data para a prestação ' + p.numeroParcelas + '. Pode apresentar uma proposta de negociação.')
    return ok('Pedido enviado ao credor para negociação.')
  })
}

const responseSchema = z.object({
  id: z.coerce.number().int().positive(),
  papel: z.enum(['CREDOR', 'DEVEDOR']),
  acao: z.enum(['PROPOR', 'ACEITAR', 'RECUSAR']),
  resposta: z.string().trim().min(5, 'Escreva uma resposta com pelo menos 5 caracteres.').max(1000),
  valor: z.coerce.number().optional(),
  data: z.string().optional(),
})

export async function respondPaymentExtension(input: z.infer<typeof responseSchema>): Promise<ActionResult> {
  const parsed = responseSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const d = parsed.data
  const me = d.papel === 'CREDOR' ? await requireCredor() : await requireDevedor()
  if (d.acao === 'PROPOR' && (!d.valor || !Number.isFinite(d.valor) || d.valor <= 0 || d.valor > 9999999999999.99 || Math.round(d.valor * 100) / 100 !== d.valor ||
    !d.data || !validDate(d.data) || d.data <= today())) return fail('Indique um valor positivo com até duas casas decimais e uma data futura válida.')
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(requests).where(eq(requests.id, d.id)).for('update')
    if (!r || (d.papel === 'CREDOR' ? r.credorId : r.devedorId) !== me.id) return fail('Negociação não encontrada.')
    const canRespond = (r.estado === 'PENDENTE' && d.papel === 'CREDOR') ||
      (r.estado === 'AGUARDA_DEVEDOR' && d.papel === 'DEVEDOR') ||
      (r.estado === 'AGUARDA_CREDOR' && d.papel === 'CREDOR')
    if (!canRespond) return fail('Esta negociação já foi respondida ou aguarda a outra parte.')
    const [p] = await tx.select().from(installments).where(eq(installments.id, r.parcelaId)).for('update')
    if (!p || p.status === 'PAGA' || balance(p) <= 0) return fail('A prestação já não está disponível.')
    const due = p.dataVencimento.toISOString().slice(0, 10)
    if (d.acao === 'PROPOR' && d.data! <= due) return fail('A nova data deve ser posterior ao vencimento atual.')
    const history: unknown[] = r.historicoNegociacao ? JSON.parse(r.historicoNegociacao) : []
    history.push({ papel: d.papel, acao: d.acao, resposta: d.resposta, valor: d.acao === 'PROPOR' ? d.valor : r.valorProposto, data: d.acao === 'PROPOR' ? d.data : r.dataProposta, em: new Date().toISOString() })
    const other = d.papel === 'CREDOR' ? r.devedorId : r.credorId
    if (d.acao === 'PROPOR') {
      await tx.update(requests).set({ valorProposto: String(d.valor), saldoBase: String(balance(p)), dataProposta: d.data,
        proponente: d.papel, estado: d.papel === 'CREDOR' ? 'AGUARDA_DEVEDOR' : 'AGUARDA_CREDOR',
        resposta: d.resposta, historicoNegociacao: JSON.stringify(history) }).where(eq(requests.id, r.id))
      await notify(tx, other, 'Nova proposta de extensão', 'Foi proposta uma nova data e um valor para a prestação. Consulte a negociação para responder.')
      return ok('Proposta enviada para a outra parte.')
    }
    if (d.acao === 'ACEITAR') {
      if (!r.valorProposto || !r.dataProposta || r.proponente === d.papel || r.dataProposta <= today() || r.dataProposta <= due)
        return fail('Não existe uma proposta válida da outra parte para aceitar.')
      if (r.saldoBase === null || Number(r.saldoBase) !== balance(p)) return fail('O saldo da prestação mudou. Apresente uma nova proposta.')
      // Allocate the explicitly agreed total, including amounts already paid.
      const agreed = allocateAgreedBalance({ principal: Number(p.valorPrincipal), juros: Number(p.valorJuros),
        multa: Number(p.valorMulta), pago: Number(p.valorPago), saldoAcordado: Number(r.valorProposto) })
      history.push({ condicoesAnteriores: { principal: p.valorPrincipal, juros: p.valorJuros,
        multa: p.valorMulta, pago: p.valorPago, vencimento: due }, condicoesAplicadas: agreed })
      await tx.update(installments).set({ dataVencimento: new Date(r.dataProposta + 'T12:00:00.000Z'),
        ...agreed, status: Number(p.valorPago) > 0 ? 'PARCIAL' : 'PENDENTE' }).where(eq(installments.id, p.id))
      const overdue = await tx.select({ id: installments.id }).from(installments)
        .where(and(eq(installments.contratoEmprestimoId, r.contratoId), eq(installments.status, 'VENCIDA')))
      if (!overdue.length) await tx.update(contratoEmprestimo).set({ status: 'ATIVO' }).where(eq(contratoEmprestimo.id, r.contratoId))
    }
    await tx.update(requests).set({ estado: d.acao === 'ACEITAR' ? 'ACEITE' : 'RECUSADA',
      resposta: d.resposta, historicoNegociacao: JSON.stringify(history), resolvidoEm: new Date() }).where(eq(requests.id, r.id))
    if (d.acao === 'RECUSAR') {
      if (due < today() && d.papel === 'CREDOR') {
        await tx.insert(penalizacao).values({ usuarioId: r.devedorId, tipo: 'ADVERTENCIA', status: 'ATIVA',
          dataInicio: today(), dataFim: null, motivo: extensionWarningReason(r.id) })
        await notify(tx, r.devedorId, 'Advertência por prestação vencida', 'Regularize a prestação vencida para voltar a solicitar empréstimos.')
      }
    }
    await notify(tx, other, d.acao === 'ACEITAR' ? 'Acordo de extensão confirmado' : 'Negociação de extensão recusada',
      d.acao === 'ACEITAR' ? 'A data e o valor acordados foram aplicados à prestação.' : 'A negociação foi recusada. ' + d.resposta)
    return ok(d.acao === 'ACEITAR' ? 'Acordo confirmado e prestação atualizada.' : 'Recusa registada.')
  })
}
