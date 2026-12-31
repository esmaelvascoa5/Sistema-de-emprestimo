import { requireAdmin } from '@/lib/session'
import { getOverdueInstallments } from '@/lib/queries/overdue'
import { PageHeader } from '@/components/page-header'
import { ExportCsvButton } from '@/components/export-csv-button'
import { OverdueModule } from '@/components/modules/overdue-module'

export const metadata = { title: 'Cobrança' }

export default async function AtrasosPage() {
  await requireAdmin()
  const atrasos = await getOverdueInstallments()

  const abertos = atrasos.filter((a) => a.status !== 'REGULARIZADO')
  const emFalta = abertos.reduce((acc, a) => acc + a.valor_atraso, 0)
  const multas = abertos.reduce((acc, a) => acc + a.multa, 0)

  return (
    <>
      <PageHeader
        eyebrow="Operações"
        title="Cobrança e atrasos"
        description={`${abertos.length} atrasos em aberto · ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(emFalta)} Kz em falta e ${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(multas)} Kz em multas acumuladas.`}
        actions={
          <ExportCsvButton
            filename="kixikila-atrasos.csv"
            headers={['Devedor', 'E-mail', 'Telefone', 'Contrato', 'Parcela', 'Vencimento', 'Dias de atraso', 'Valor em falta (Kz)', 'Multa (Kz)', 'Estado']}
            rows={atrasos.map((a) => [
              `${a.name} ${a.sobrenome}`,
              a.email,
              a.telefone,
              a.numero_contrato,
              a.numero_parcelas,
              a.data_vencimento,
              a.dias_atraso,
              a.valor_atraso,
              a.multa,
              a.status,
            ])}
          />
        }
      />
      <OverdueModule rows={atrasos} />
    </>
  )
}
