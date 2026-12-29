'use client'

import { PrinterIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function PrintReportButton() {
  return (
    <Button className="print-hide" variant="outline" onClick={() => window.print()}>
      <PrinterIcon className="size-4" />
      Guardar em PDF
    </Button>
  )
}
