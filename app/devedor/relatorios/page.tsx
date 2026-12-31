import { requireDevedor } from '@/lib/session'
import { ReportPage, type ReportSearch } from '@/components/reports/report-page'

export const metadata = { title: 'Relatórios do devedor' }

export default async function Page({ searchParams }: { searchParams: Promise<ReportSearch> }) {
  const user = await requireDevedor()
  return <ReportPage role="DEVEDOR" userId={user.id} search={await searchParams} />
}
