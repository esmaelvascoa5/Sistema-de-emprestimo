'use client'

import { DownloadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

function escapeCell(value: unknown) {
  const s = value === null || value === undefined ? '' : String(value)
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

export function ExportCsvButton({
  filename,
  headers,
  rows,
  label = 'Exportar CSV',
  variant = 'outline',
}: {
  filename: string
  headers: string[]
  rows: (string | number | null | undefined)[][]
  label?: string
  variant?: 'outline' | 'default'
}) {
  function handleExport() {
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(';')).join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <Button variant={variant} onClick={handleExport}>
      <DownloadIcon className="size-4" />
      {label}
    </Button>
  )
}
