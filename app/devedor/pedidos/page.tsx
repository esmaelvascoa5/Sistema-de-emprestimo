import { requireDevedor } from '@/lib/session'
import { getDevedorPedidos } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { DevedorRequests } from '@/components/portal/devedor-requests'
import { hasActiveLoanPenalty } from '@/lib/loan-eligibility'

export const metadata = { title: 'Meus pedidos' }

export default async function DevedorPedidosPage() {
  const me = await requireDevedor()
  const [pedidos, blocked] = await Promise.all([getDevedorPedidos(me.id), hasActiveLoanPenalty(me.id)])
  const emAberto = pedidos.filter((p) => p.status === 'PENDENTE' || p.status === 'EM_ANALISE').length

  return (
    <>
      <PageHeader
        eyebrow="Painel do devedor"
        title="Meus pedidos de empréstimo"
        description={`${pedidos.length} ${pedidos.length === 1 ? 'pedido submetido' : 'pedidos submetidos'} · ${emAberto} em aberto a receber propostas.`}
      />
      <DevedorRequests rows={pedidos} blocked={blocked} />
    </>
  )
}
