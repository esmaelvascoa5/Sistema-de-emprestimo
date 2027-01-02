import { requireDevedor } from '@/lib/session'
import { getExtensionRequests } from '@/lib/queries/extensions'
import { PageHeader } from '@/components/page-header'
import { ExtensionRequests } from '@/components/portal/extension-requests'

export const metadata = { title: 'Negociações de vencimento' }

export default async function DebtorExtensionsPage() {
  const me = await requireDevedor()
  const rows = await getExtensionRequests(me.id, 'DEVEDOR')
  return <><PageHeader eyebrow="Painel do devedor" title="Negociações de vencimento" description="Consulte, aceite ou apresente uma contraproposta ao credor."/><ExtensionRequests rows={rows} papel="DEVEDOR"/></>
}
