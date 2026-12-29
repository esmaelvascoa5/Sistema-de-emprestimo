import { requireCredor } from '@/lib/session'
import { PortalProfilePage } from '@/components/portal/profile-page'

export const metadata = { title: 'O meu perfil' }

export default async function CredorPerfilPage() {
  const me = await requireCredor()
  return (
    <PortalProfilePage
      user={me}
      title="O meu perfil"
      description="Atualize os seus dados pessoais, contactos e credenciais de acesso ao painel do credor."
    />
  )
}
