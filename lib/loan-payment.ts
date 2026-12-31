import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensurePaymentMethodColumn } from '@/lib/db/ensure'
import { contratoEmprestimo, pagamento, parcelasEmprestimo } from '@/lib/db/schema'
import { notify, notifyAdmins } from '@/lib/action-utils'
import type { ActionResult } from '@/components/action-button'

type Contrato = typeof contratoEmprestimo.$inferSelect

const round2 = (n: number) => Math.round(n * 100) / 100

export async function registerInstallmentPayment(input: {
  contrato: Contrato
  parcelaId: number
  valor: number
  metodo: string
  iban?: string | null
  bancoNome?: string | null
  express?: string | null
  referencia: string
}): Promise<ActionResult> {
  const { contrato, parcelaId, valor, metodo, referencia } = input
  await ensurePaymentMethodColumn()

  if (contrato.status === 'CANCELADO' || contrato.status === 'INCOBRAVEL') {
    return { ok: false, error: 'Não é possível registar pagamentos num contrato cancelado ou incobrável.' }
  }

  const [parcela] = await db.select().from(parcelasEmprestimo).where(eq(parcelasEmprestimo.id, parcelaId))
  if (!parcela || parcela.contratoEmprestimoId !== contrato.id) {
    return { ok: false, error: 'Parcela inválida para este contrato.' }
  }
  if (parcela.status === 'PAGA') return { ok: false, error: 'Esta parcela já foi liquidada.' }

  let emFalta = round2(
    Number(parcela.valorPrincipal) +
      Number(parcela.valorJuros) +
      Number(parcela.valorMulta) -
      Number(parcela.valorPago),
  )
  const pendingPayments = await db
    .select({ valor: pagamento.valor })
    .from(pagamento)
    .where(and(eq(pagamento.parcelaId, parcela.id), eq(pagamento.status, 'PENDENTE')))
  emFalta = round2(emFalta - pendingPayments.reduce((total, item) => total + Number(item.valor), 0))
  if (emFalta <= 0) return { ok: false, error: 'Esta parcela não tem valor em dívida.' }
  if (valor > emFalta) {
    return { ok: false, error: `O valor excede o montante em dívida (${emFalta.toLocaleString('pt-PT')} Kz).` }
  }

  await db.transaction(async (tx) => {
    const [pg] = await tx
      .insert(pagamento)
      .values({
        contratoEmprestimoId: contrato.id,
        parcelaId: parcela.id,
        usuarioSolicitanteId: contrato.usuarioSolicitanteId,
        usuarioDinheiro: contrato.usuarioDinhId,
        valor: String(valor),
        metodoPagamento: metodo,
        referencia,
        iban: input.iban ?? null,
        bancoNome: input.bancoNome ?? null,
        express: input.express ?? null,
        dataPagamento: new Date(),
        status: 'PENDENTE',
      })
      .$returningId()

    if (contrato.usuarioDinhId !== contrato.usuarioSolicitanteId) {
      await notify(
        tx,
        contrato.usuarioDinhId,
        'Pagamento submetido',
        `O devedor submeteu um pagamento de ${valor.toLocaleString('pt-PT')} Kz na parcela n.º ${parcela.numeroParcelas} do contrato ${contrato.numeroContrato}. Aguarda confirmação.`,
      )
    }
    await notifyAdmins(
      tx,
      'Pagamento por confirmar',
      `Foi submetido um pagamento de ${valor.toLocaleString('pt-PT')} Kz na parcela ${parcela.numeroParcelas} do contrato ${contrato.numeroContrato}.`,
    )
  })

  return {
    ok: true,
    message: metodo === 'EXPRESS'
      ? 'Pedido de pagamento registado como pendente. A cobrança automática no Multicaixa Express ainda não está ligada; aguarde as instruções de pagamento e a validação no painel.'
      : 'Pagamento submetido. A prestação será atualizada após a confirmação no painel.',
  }
}
