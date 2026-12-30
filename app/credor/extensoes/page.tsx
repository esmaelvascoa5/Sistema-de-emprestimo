import { requireCredor } from '@/lib/session'
import { getCreditorExtensionRequests } from '@/lib/queries/extensions'
import { PageHeader } from '@/components/page-header'
import { ExtensionRequests } from '@/components/portal/extension-requests'

export const metadata = { title: 'Extensões de vencimento' }

export default async function CredorExtensionsPage() {
  const me = await requireCredor()
  const rows = await getCreditorExtensionRequests(me.id)
  return <><PageHeader eyebrow="Painel do credor" title="Extensões de vencimento" description="Analise pedidos dos devedores e decida se aceita a nova data de pagamento."/><ExtensionRequests rows={rows}/></>
}
