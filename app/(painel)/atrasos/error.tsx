'use client'

import { Button } from '@/components/ui/button'

export default function OverdueError({ retry }: { error: Error; retry: () => void }) {
  return (
    <section role="alert" className="rounded-xl border bg-card p-6">
      <h2 className="font-semibold">Não foi possível carregar os atrasos</h2>
      <p className="mt-2 text-sm text-muted-foreground">Tente novamente para consultar a cobrança.</p>
      <Button className="mt-4" onClick={retry}>Tentar novamente</Button>
    </section>
  )
}
