'use client'

import { useState } from 'react'
import { DownloadIcon, Loader2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PdfReport } from '@/lib/reports/pdf'

export function ReportPdfButton({ report }: { report: PdfReport }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function download() {
    setPending(true)
    setError('')
    try {
      const { downloadReportPdf } = await import('@/lib/reports/pdf')
      await downloadReportPdf(report)
    } catch {
      setError('Não foi possível gerar o PDF. Tente novamente.')
    } finally { setPending(false) }
  }
  return <div className="flex flex-col items-end gap-1">
    <Button variant="outline" type="button" disabled={pending} onClick={() => void download()}>
      {pending ? <Loader2Icon className="size-4 animate-spin" /> : <DownloadIcon className="size-4" />}
      {pending ? 'A gerar PDF...' : 'Gerar PDF'}
    </Button>
    {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
  </div>
}
