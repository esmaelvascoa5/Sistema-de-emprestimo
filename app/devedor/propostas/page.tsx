import { requireDevedor } from '@/lib/session'
import { getDevedorPropostas } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { DevedorProposals } from '@/components/portal/devedor-proposals'

export const metadata = { title: 'Propostas recebidas' }

export default async function DevedorPropostasPage() {
  const me = await requireDevedor()
  const propostas = await getDevedorPropostas(me.id)
  const pendentes = propostas.filter((p) => p.status === 'PENDENTE').length

  return (
    <>
      <PageHeader
        eyebrow="Painel do devedor"
        title="Propostas recebidas"
        description={`${propostas.length} ${propostas.length === 1 ? 'proposta recebida' : 'propostas recebidas'} · ${pendentes} a aguardar decisão. Aceitar uma proposta cria automaticamente o contrato.`}
      />
      <DevedorProposals rows={propostas} />
    </>
  )
}
