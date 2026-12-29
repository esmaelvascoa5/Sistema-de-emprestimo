import { requireCredor } from '@/lib/session'
import { getCredorOportunidades } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { CredorOportunidades } from '@/components/portal/credor-oportunidades'

export const metadata = { title: 'Oportunidades' }

export default async function CredorPedidosPage() {
  const me = await requireCredor()
  const oportunidades = await getCredorOportunidades(me.id)

  return (
    <>
      <PageHeader
        eyebrow="Painel do credor"
        title="Oportunidades de financiamento"
        description={`${oportunidades.length} ${oportunidades.length === 1 ? 'pedido em aberto' : 'pedidos em aberto'} à espera de propostas de credores.`}
      />
      <CredorOportunidades rows={oportunidades} />
    </>
  )
}
