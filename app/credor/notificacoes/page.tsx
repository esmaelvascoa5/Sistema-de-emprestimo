import { requireCredor } from '@/lib/session'
import { getUserNotifications, getUnreadNotifications } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { PortalNotifications } from '@/components/portal/notifications-list'

export const metadata = { title: 'Notificações' }

export default async function CredorNotificacoesPage() {
  const me = await requireCredor()
  const [items, unread] = await Promise.all([getUserNotifications(me.id), getUnreadNotifications(me.id)])

  return (
    <>
      <PageHeader
        eyebrow="Painel do credor"
        title="Notificações"
        description={`${items.length} ${items.length === 1 ? 'notificação' : 'notificações'} · ${unread} por ler. Atualizações sobre propostas, contratos e pagamentos recebidos.`}
      />
      <PortalNotifications items={items} />
    </>
  )
}
