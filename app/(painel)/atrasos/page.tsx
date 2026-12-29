import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import { ExportCsvButton } from '@/components/export-csv-button'
import { OverdueModule, type AtrasoRow } from '@/components/modules/overdue-module'

export const metadata = { title: 'Cobrança' }

export default async function AtrasosPage() {
  await requireAdmin()
  const atrasos = await rows<AtrasoRow>(sql`
    select a.id, pa.id as parcela_id,
           coalesce(a.dias_atraso, datediff(curdate(), date(pa.data_vencimento))) as dias_atraso,
           greatest(pa.valor_principal + pa.valor_juros + pa.valor_multa - pa.valor_pago, 0) + 0.0 as valor_atraso,
           coalesce(a.multa, 0) + 0.0 as multa,
           coalesce(a.status, 'ABERTO') as status,
           coalesce(a.data_inicio_atraso, date(pa.data_vencimento)) as data_inicio_atraso,
           c.id as contrato_id, c.numero_contrato, c.status as contrato_status,
           pa.numero_parcelas, pa.data_vencimento as data_vencimento, pa.valor_pago + 0.0 as valor_pago,
           u.id as usuario_id, u.name, u.sobrenome, u.email, u.telefone,
           (select coalesce(sum(greatest(pa2.valor_principal + pa2.valor_juros + pa2.valor_multa - pa2.valor_pago, 0)), 0) from parcelas_emprestimo pa2 where pa2.contrato_emprestimo_id = c.id and date(pa2.data_vencimento) < curdate() and pa2.status <> 'PAGA') + 0.0 as total_contrato,
           (select count(*) from parcelas_emprestimo pa2 where pa2.contrato_emprestimo_id = c.id and date(pa2.data_vencimento) < curdate() and pa2.status <> 'PAGA') + 0 as atrasos_contrato
    from parcelas_emprestimo pa
    join contrato_emprestimo c on c.id = pa.contrato_emprestimo_id
    left join atraso_emprestimo a on a.id = (select max(a2.id) from atraso_emprestimo a2 where a2.parcela_id = pa.id and a2.status in ('ABERTO', 'NEGOCIADO'))
    join \`user\` u on u.id = c.usuario_solicitante_id
    where date(pa.data_vencimento) < curdate()
      and pa.status <> 'PAGA'
      and pa.valor_principal + pa.valor_juros + pa.valor_multa > pa.valor_pago
      and c.status in ('ATIVO', 'EM_ATRASO')
    order by coalesce(a.dias_atraso, datediff(curdate(), date(pa.data_vencimento))) desc
  `)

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
