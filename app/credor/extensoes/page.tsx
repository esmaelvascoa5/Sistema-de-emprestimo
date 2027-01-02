import { requireCredor } from '@/lib/session'
import { getExtensionRequests } from '@/lib/queries/extensions'
import { PageHeader } from '@/components/page-header'
import { ExtensionRequests } from '@/components/portal/extension-requests'

export const metadata = { title: 'Extensões de vencimento' }

export default async function CredorExtensionsPage() {
  const me = await requireCredor()
  const rows = await getExtensionRequests(me.id, 'CREDOR')
  return <><PageHeader eyebrow="Painel do credor" title="Extensões de vencimento" description="Negocie a data e o valor com o devedor antes de alterar a prestação."/><ExtensionRequests rows={rows} papel="CREDOR"/></>
}
