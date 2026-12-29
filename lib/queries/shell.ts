import { sql } from 'drizzle-orm'
import { firstRow, toNum } from './raw'
import type { ShellCounts } from '@/components/shell/app-shell'

export async function getShellData(adminId: string): Promise<{
  counts: ShellCounts
  risk: { rate: number; overdue: number }
}> {
  const row = await firstRow<Record<string, unknown>>(sql`
    select
      (select count(*) from pedido_emprestimo where status in ('PENDENTE', 'EM_ANALISE')) + 0 as pedidos,
      (select count(*) from proposta_emprestimo where status = 'PENDENTE') + 0 as propostas,
      (select count(*) from pagamento where status = 'PENDENTE') + 0 as pagamentos,
      (select count(*) from documento where status = 'PENDENTE') + 0 as documentos,
      (select count(*) from atraso_emprestimo where status = 'ABERTO') + 0 as atrasos,
      (select count(*) from notificacoes where not lida and usuario_id = ${adminId}) + 0 as notificacoes,
      (select count(*) from parcelas_emprestimo where status = 'VENCIDA') + 0 as vencidas,
      (select count(*) from parcelas_emprestimo where status = 'PAGA') + 0 as pagas
  `)

  const vencidas = toNum(row?.vencidas)
  const pagas = toNum(row?.pagas)
  const total = vencidas + pagas

  return {
    counts: {
      pedidos: toNum(row?.pedidos),
      propostas: toNum(row?.propostas),
      pagamentos: toNum(row?.pagamentos),
      documentos: toNum(row?.documentos),
      atrasos: toNum(row?.atrasos),
      notificacoes: toNum(row?.notificacoes),
    },
    risk: {
      overdue: vencidas,
      rate: total === 0 ? 0 : (vencidas / total) * 100,
    },
  }
}
