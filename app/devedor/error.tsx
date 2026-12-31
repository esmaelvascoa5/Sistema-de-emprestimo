'use client'

export default function DevedorError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <section className="mx-auto max-w-lg rounded-xl border border-border bg-card p-6" role="alert">
      <h1 className="text-lg font-semibold">Não foi possível carregar o painel</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Os dados estão temporariamente indisponíveis. Tente novamente. Se o problema continuar, contacte o administrador.
      </p>
      {error.digest && <p className="mt-2 text-xs text-muted-foreground">Referência: {error.digest}</p>}
      <button type="button" onClick={retry} className="mt-4 rounded-md bg-primary px-4 py-2 text-primary-foreground">
        Tentar novamente
      </button>
    </section>
  )
}
