import { requireAdmin } from '@/lib/session'
import { getRestructuringRequests } from '@/lib/queries/restructuring'
import { PageHeader } from '@/components/page-header'
import { RestructuringModule } from '@/components/modules/restructuring-module'

export const metadata = { title: 'Reestruturações' }
export default async function AdminRestructuringPage() {
  const actor = await requireAdmin()
  const rows = await getRestructuringRequests(actor.id, true)
  return <><PageHeader eyebrow="Administração" title="Pedidos de reestruturação" description="Revise pedidos e comunique a decisão ao devedor."/><RestructuringModule rows={rows}/></>
}
