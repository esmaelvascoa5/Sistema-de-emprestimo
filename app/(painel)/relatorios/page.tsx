import { requireAdmin } from '@/lib/session'
import { ReportPage, type ReportSearch } from '@/components/reports/report-page'

export const metadata = { title: 'Relatórios administrativos' }

export default async function Page({ searchParams }: { searchParams: Promise<ReportSearch> }) {
  await requireAdmin()
  return <ReportPage role="ADMIN" userId="" search={await searchParams} />
}
