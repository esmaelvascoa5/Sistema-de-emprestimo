import { requireCredor } from '@/lib/session'
import { getCredorPropostas } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { CredorPropostas } from '@/components/portal/credor-propostas'

export const metadata = { title: 'As minhas propostas' }

export default async function CredorPropostasPage() {
  const me = await requireCredor()
  const propostas = await getCredorPropostas(me.id)
  const pendentes = propostas.filter((p) => p.status === 'PENDENTE').length
  const aceites = propostas.filter((p) => p.status === 'ACEITE').length

  return (
    <>
      <PageHeader
        eyebrow="Painel do credor"
        title="As minhas propostas"
        description={`${propostas.length} ${propostas.length === 1 ? 'proposta enviada' : 'propostas enviadas'} · ${pendentes} pendentes · ${aceites} aceites.`}
      />
      <CredorPropostas rows={propostas} />
    </>
  )
}
