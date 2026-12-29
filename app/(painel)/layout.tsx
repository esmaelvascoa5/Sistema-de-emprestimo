import { requireAdmin } from '@/lib/session'
import { getShellData } from '@/lib/queries/shell'
import { AppShell } from '@/components/shell/app-shell'

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin()
  const { counts, risk } = await getShellData(admin.id)

  return (
    <AppShell
      user={{ name: admin.name, sobrenome: admin.sobrenome ?? '', email: admin.email, tipo: admin.tipo }}
      counts={counts}
      risk={risk}
    >
      {children}
    </AppShell>
  )
}
