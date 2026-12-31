import { requireCredor } from '@/lib/session'
import { ReportPage, type ReportSearch } from '@/components/reports/report-page'

export const metadata = { title: 'Relatórios do credor' }

export default async function Page({ searchParams }: { searchParams: Promise<ReportSearch> }) {
  const user = await requireCredor()
  return <ReportPage role="CREDOR" userId={user.id} search={await searchParams} />
}
