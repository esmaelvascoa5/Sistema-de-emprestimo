import { requireDevedor } from '@/lib/session'
import { getDevedorResumo, getUnreadNotifications } from '@/lib/queries/portal'
import { PortalShell } from '@/components/shell/portal-shell'

export const metadata = { title: 'Painel do devedor' }

export default async function DevedorLayout({ children }: { children: React.ReactNode }) {
  const me = await requireDevedor()
  const [resumo, notificacoes] = await Promise.all([getDevedorResumo(me.id), getUnreadNotifications(me.id)])

  return (
    <PortalShell
      role="DEVEDOR"
      user={{ name: me.name, sobrenome: me.sobrenome ?? '', email: me.email }}
      counts={{ propostas: resumo.propostas_pendentes, notificacoes }}
    >
      {children}
    </PortalShell>
  )
}
