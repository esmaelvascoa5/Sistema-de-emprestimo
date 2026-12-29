import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureSchema } from '@/lib/db/ensure'
import { contratoEmprestimo, notificacoes, parcelasEmprestimo } from '@/lib/db/schema'
import { today } from '@/lib/action-utils'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  await ensureSchema()
  const dueDate = new Date(`${today()}T00:00:00.000Z`)
  dueDate.setUTCDate(dueDate.getUTCDate() + 3)
  const targetDate = dueDate.toISOString().slice(0, 10)

  const due = await db
    .select({
      id: parcelasEmprestimo.id,
      numero: parcelasEmprestimo.numeroParcelas,
      vencimento: parcelasEmprestimo.dataVencimento,
      principal: parcelasEmprestimo.valorPrincipal,
      juros: parcelasEmprestimo.valorJuros,
      contrato: contratoEmprestimo.numeroContrato,
      usuarioId: contratoEmprestimo.usuarioSolicitanteId,
    })
    .from(parcelasEmprestimo)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, parcelasEmprestimo.contratoEmprestimoId))
    .where(
      and(
        eq(parcelasEmprestimo.status, 'PENDENTE'),
        eq(sql<string>`date(${parcelasEmprestimo.dataVencimento})`, targetDate),
        inArray(contratoEmprestimo.status, ['ATIVO', 'EM_ATRASO']),
      ),
    )

  let sent = 0
  for (const item of due) {
    const title = 'Prestação vence em 3 dias'
    const [alreadySent] = await db
      .select({ id: notificacoes.id })
      .from(notificacoes)
      .where(and(eq(notificacoes.idParcela, item.id), eq(notificacoes.titulo, title)))
      .limit(1)
    if (alreadySent) continue

    const amount = Number(item.principal) + Number(item.juros)
    await db.insert(notificacoes).values({
      usuarioId: item.usuarioId,
      idParcela: item.id,
      titulo: title,
      mensagem: `A prestação n.º ${item.numero} do contrato ${item.contrato}, no valor de ${amount.toLocaleString('pt-PT')} Kz, vence em ${targetDate}. Faça o pagamento dentro do prazo.`,
    })
    sent += 1
  }

  return Response.json({ checked: due.length, sent, dueDate: targetDate })
}
