import { requireDevedor } from '@/lib/session'
import { getDevedorContratos, getDevedorParcelas } from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { DevedorContracts } from '@/components/portal/devedor-contracts'
import { getDevedorRestructuringRequests } from '@/lib/queries/restructuring'
import { RestructuringFollowup } from '@/components/portal/restructuring-followup'

export const metadata = { title: 'Contratos' }

export default async function DevedorContratosPage() {
  const me = await requireDevedor()
  const [contratos, parcelas, reestruturacoes] = await Promise.all([getDevedorContratos(me.id), getDevedorParcelas(me.id), getDevedorRestructuringRequests(me.id)])
  const ativos = contratos.filter((c) => c.status === 'ATIVO' || c.status === 'EM_ATRASO' || c.status === 'EM_INCUMPRIMENTO').length

  return (
    <>
      <PageHeader
        eyebrow="Painel do devedor"
        title="Contratos e prestações"
        description={`${contratos.length} ${contratos.length === 1 ? 'contrato' : 'contratos'} · ${ativos} em curso. Pague as prestações em aberto diretamente aqui.`}
      />
      <DevedorContracts contratos={contratos} parcelas={parcelas} />
      <RestructuringFollowup rows={reestruturacoes} />
    </>
  )
}
