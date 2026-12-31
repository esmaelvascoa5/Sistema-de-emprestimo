import { REPORTS, type ReportRole } from '@/lib/reports/catalog'
import { getReportRows, type ReportRow } from '@/lib/reports/data'
import { ReportPdfButton } from '@/components/reports/pdf-button'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SelectNative } from '@/components/select-native'
import { formatKz, formatNumber } from '@/lib/format'

export type ReportSearch = Record<string, string | string[] | undefined>
const moneyKeys = new Set(['capital','interest','paid','balance','requested','approved','funded','completed','received','amount','fine','interestPaid','finePaid','expected','capitalPaid','capitalBalance','interestBalance'])
const roleNames: Record<ReportRole, string> = { ADMIN: 'Administrador', CREDOR: 'Credor', DEVEDOR: 'Devedor' }
const text = (v: unknown) => String(v ?? '')
const numeric = (v: unknown) => Number.isFinite(Number(v)) ? Number(v) : 0
function display(key: string, value: ReportRow[string]) {
  if (value === null || value === undefined || value === '') return '—'
  if ((key === 'date' || key === 'nextDue') && /^\d{4}-\d{2}-\d{2}$/.test(text(value))) return text(value).split('-').reverse().join('/')
  if (moneyKeys.has(key)) return formatKz(value, true)
  if (key === 'yield') return formatNumber(value, 2) + '%'
  return text(value)
}
const field = 'grid gap-1.5 text-sm'

export async function ReportPage({ role, userId, search }: { role: ReportRole; userId: string; search: ReportSearch }) {
  const get = (key: string) => typeof search[key] === 'string' ? (search[key] as string).slice(0, 200) : ''
  const catalog = REPORTS[role]
  const report = catalog.find((r) => r.id === get('tipo')) ?? catalog[0]
  let data = await getReportRows({ role, userId }, report.source)
  if (['inadimplencia','atrasos','atraso'].includes(report.id)) data = data.filter((r) => numeric(r.days) > 0 && numeric(r.balance) > 0 && ['ATIVO','EM_ATRASO','EM_INCUMPRIMENTO','EM_RENEGOCIACAO'].includes(text(r.contractStatus)))
  if (report.id === 'financeiro') data = data.filter((r) => r.status !== 'CANCELADO')
  if (report.id === 'pendentes' || report.id === 'dividas') data = data.filter((r) => numeric(r.balance) > 0 && !['CANCELADO'].includes(text(r.status)))
  if (report.id === 'recebidos') data = data.filter((r) => r.status === 'CONFIRMADO')
  const statuses = [...new Set(data.map((r) => text(r.status)).filter(Boolean))].sort()
  const methods = [...new Set(data.map((r) => text(r.method)).filter(Boolean))].sort()
  const method = get('metodo')
  const amountKey = report.totals.includes(get('campo')) ? get('campo') : report.totals[0] ?? ''
  const from = get('de'), to = get('ate'), status = get('estado'), party = get('pessoa').trim().toLowerCase()
  const contract = get('contrato').trim().toLowerCase()
  const min = get('min'), max = get('max'), minDays = get('diasMin'), maxDays = get('diasMax'), profile = get('perfil')
  const filtered = data.filter((r) => {
    const date = text(r.date)
    return (!from || date >= from) && (!to || date <= to) && (!status || r.status === status)
      && (!method || r.method === method)
      && (!party || [r.party,r.borrower,r.creditor].some((v) => text(v).toLowerCase().includes(party)))
      && (!contract || text(r.contract).toLowerCase().includes(contract))
      && (!profile || r.role === profile)
      && (!min || !amountKey || numeric(r[amountKey]) >= Number(min))
      && (!max || !amountKey || numeric(r[amountKey]) <= Number(max))
      && (!minDays || numeric(r.days) >= Number(minDays)) && (!maxDays || numeric(r.days) <= Number(maxDays))
  })
  const columns = report.columns
  const labels = Object.fromEntries(columns)
  const totals = report.totals.map((key) => {
    const total = filtered.reduce((sum, r) => sum + numeric(r[key]), 0)
    return (labels[key] ?? key) + ' · ' + display(key, total)
  })
  const filters = [
    from && 'Desde ' + from, to && 'Até ' + to, status && 'Estado ' + status, method && 'Método ' + method, party && 'Pessoa ' + party,
    contract && 'Contrato ' + contract, profile && 'Perfil ' + profile,
    min && 'Mínimo ' + min + ' (' + amountKey + ')', max && 'Máximo ' + max + ' (' + amountKey + ')',
    minDays && 'Dias mínimos ' + minDays, maxDays && 'Dias máximos ' + maxDays,
  ].filter(Boolean)
  const printable = { title: report.title, profile: roleNames[role], filters,
    headers: columns.map(([, label]) => label),
    rows: filtered.map((r) => columns.map(([key]) => display(key, r[key]))), totals }
  const hasDays = data.some((r) => r.days !== undefined)
  const hasContract = columns.some(([key]) => key === 'contract')
  const hasParty = columns.some(([key]) => key === 'party')
  return <>
    <PageHeader eyebrow={'Painel · ' + roleNames[role]} title="Relatórios" description="Selecione um relatório, aplique os filtros e guarde o resultado em PDF." actions={<ReportPdfButton report={printable} />} />
    <form method="get" className="mb-5 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className={field}>Tipo de relatório
        <SelectNative name="tipo" defaultValue={report.id}>{catalog.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</SelectNative>
      </label>
      <label className={field}>Data inicial <Input name="de" type="date" defaultValue={from} /></label>
      <label className={field}>Data final <Input name="ate" type="date" defaultValue={to} /></label>
      <label className={field}>Estado
        <SelectNative name="estado" defaultValue={status}><option value="">Todos</option>{statuses.map((v) => <option key={v} value={v}>{v}</option>)}</SelectNative>
      </label>
      {!!methods.length && <label className={field}>Método de pagamento
        <SelectNative name="metodo" defaultValue={method}><option value="">Todos</option>{methods.map((v) => <option key={v}>{v}</option>)}</SelectNative>
      </label>}
      {hasParty && <label className={field}>Nome ou contraparte <Input name="pessoa" defaultValue={get('pessoa')} placeholder="Pesquisar nome" /></label>}
      {hasContract && <label className={field}>Contrato <Input name="contrato" defaultValue={get('contrato')} placeholder="Número do contrato" /></label>}
      {report.source === 'users' && <label className={field}>Perfil
        <SelectNative name="perfil" defaultValue={profile}><option value="">Todos</option>{['ADMIN','CREDOR','DEVEDOR','UTILIZADOR'].map((v) => <option key={v}>{v}</option>)}</SelectNative>
      </label>}
      {report.totals.length > 0 && <>
        <label className={field}>Campo de valor
          <SelectNative name="campo" defaultValue={amountKey}>{report.totals.map((k) => <option key={k} value={k}>{labels[k] ?? k}</option>)}</SelectNative>
        </label>
        <label className={field}>Valor mínimo <Input name="min" type="number" step="0.01" defaultValue={min} /></label>
        <label className={field}>Valor máximo <Input name="max" type="number" step="0.01" defaultValue={max} /></label>
      </>}
      {hasDays && <>
        <label className={field}>Dias mínimos de atraso <Input name="diasMin" type="number" min="0" defaultValue={minDays} /></label>
        <label className={field}>Dias máximos de atraso <Input name="diasMax" type="number" min="0" defaultValue={maxDays} /></label>
      </>}
      <div className="flex items-end gap-2"><Button type="submit">Gerar relatório</Button><Button variant="outline" nativeButton={false} render={<a href={'?tipo=' + report.id} />}>Limpar</Button></div>
    </form>
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <h2 className="font-display text-lg font-semibold">{report.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{filtered.length} registos · {roleNames[role]}</p>
      {filtered.length ? <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b text-left text-xs text-muted-foreground">{columns.map(([key, label]) => <th key={key} className="px-2 py-3 font-medium">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{filtered.map((r, i) => <tr key={i}>{columns.map(([key]) => <td key={key} className="px-2 py-3">{display(key, r[key])}</td>)}</tr>)}</tbody>
      </table></div> : <p className="mt-4 text-sm text-muted-foreground">Sem registos para estes filtros.</p>}
      {!!totals.length && <div className="mt-4 grid gap-2 border-t border-border pt-4 text-sm font-medium sm:grid-cols-2">{totals.map((v) => <p key={v}>{v}</p>)}</div>}
      <p className="mt-4 text-xs text-muted-foreground">Valores estimados repartem pagamentos proporcionais entre capital, juros e multas. Gerar PDF descarrega o relatório filtrado.</p>
      {report.id === 'renegociacoes' && <p className="mt-2 text-xs text-muted-foreground">As condições anteriores e novas só estão disponíveis quando constam da resposta registada. O sistema não guarda uma versão histórica estruturada dessas condições.</p>}
    </section>
  </>
}
