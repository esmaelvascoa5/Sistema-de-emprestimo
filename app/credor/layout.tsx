import { requireCredor } from '@/lib/session'
import { getCredorResumo, getUnreadNotifications } from '@/lib/queries/portal'
import { PortalShell } from '@/components/shell/portal-shell'

export const metadata = { title: 'Painel do credor' }

export default async function CredorLayout({ children }: { children: React.ReactNode }) {
  const me = await requireCredor()
  const [resumo, notificacoes] = await Promise.all([getCredorResumo(me.id), getUnreadNotifications(me.id)])

  return (
    <PortalShell
      role="CREDOR"
      user={{ name: me.name, sobrenome: me.sobrenome ?? '', email: me.email }}
      counts={{ propostas: resumo.propostas_pendentes, notificacoes }}
    >
      {children}
    </PortalShell>
  )
}
