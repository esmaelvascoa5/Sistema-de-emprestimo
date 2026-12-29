import { requireDevedor } from '@/lib/session'
import { getUserNotifications, getUnreadNotifications } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { PortalNotifications } from '@/components/portal/notifications-list'

export const metadata = { title: 'Notificações' }

export default async function DevedorNotificacoesPage() {
  const me = await requireDevedor()
  const [items, unread] = await Promise.all([getUserNotifications(me.id), getUnreadNotifications(me.id)])

  return (
    <>
      <PageHeader
        eyebrow="Painel do devedor"
        title="Notificações"
        description={`${items.length} ${items.length === 1 ? 'notificação' : 'notificações'} · ${unread} por ler. Atualizações sobre pedidos, propostas, contratos e pagamentos.`}
      />
      <PortalNotifications items={items} />
    </>
  )
}
