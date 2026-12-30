import { requireCredor } from '@/lib/session'
import { getRestructuringRequests } from '@/lib/queries/restructuring'
import { PageHeader } from '@/components/page-header'
import { RestructuringModule } from '@/components/modules/restructuring-module'

export const metadata = { title: 'Reestruturações' }
export default async function CredorRestructuringPage() {
  const actor = await requireCredor()
  const rows = await getRestructuringRequests(actor.id, false)
  return <><PageHeader eyebrow="Painel do credor" title="Pedidos de reestruturação" description="Analise pedidos de revisão e responda ao devedor."/><RestructuringModule rows={rows}/></>
}
