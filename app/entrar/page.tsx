import { redirect } from 'next/navigation'
import { ShieldCheckIcon, GitBranchIcon, ScanLineIcon, LandmarkIcon } from 'lucide-react'
import { getSession, homeForTipo } from '@/lib/session'
import { LoginForm } from '@/components/auth/login-form'
import { BrandMark } from '@/components/brand-mark'

const PILLARS = [
  { icon: GitBranchIcon, title: 'Fluxo único de crédito', text: 'Do pedido à proposta, contrato e pagamento — sem folhas de cálculo soltas.' },
  { icon: ScanLineIcon, title: 'Cobrança monitorizada', text: 'Parcelas vencidas, mora e penalizações sinalizadas em tempo real.' },
  { icon: LandmarkIcon, title: 'Feito para Angola', text: 'Kwanza (AOA), 18 províncias e 62 municípios, bancos nacionais integrados.' },
]

export const metadata = { title: 'Entrar' }

export default async function EntrarPage() {
  const session = await getSession()
  if (session?.user) {
    const u = session.user as { tipo?: string; status?: string }
    redirect(u.status === 'BLOQUEADO' || u.status === 'SUSPENSO' ? '/sem-acesso' : homeForTipo(u.tipo))
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="ledger-grid relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-ink-foreground lg:flex">
        <div className="relative flex items-center gap-3">
          <BrandMark size="lg" />
          <div className="leading-none">
            <p className="font-display text-lg font-semibold">Kixikila</p>
            <p className="mt-1 text-[11px] tracking-widest text-ink-muted uppercase">Crédito colaborativo</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <p className="font-mono text-[11px] tracking-widest text-primary uppercase">Crédito colaborativo · Angola</p>
          <h2 className="mt-4 font-display text-4xl leading-[1.1] font-semibold text-balance">
            Toda a carteira de crédito, num único livro de operações.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-muted">
            Acompanhe pedidos de empréstimo, propostas de credores, contratos ativos, reembolsos e risco de
            incumprimento a partir de uma única consola.
          </p>
        </div>

        <ul className="relative flex flex-col gap-5">
          {PILLARS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3.5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-ink-line bg-white/[0.03] text-primary">
                <Icon className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mb-10 flex items-center gap-3 lg:hidden">
          <BrandMark />
          <div className="leading-none">
            <p className="font-display text-base font-semibold">Kixikila</p>
            <p className="mt-1 text-[11px] tracking-wide text-muted-foreground uppercase">Crédito colaborativo</p>
          </div>
        </div>
        <LoginForm />
        <p className="mt-10 flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-3.5" />
          Acesso auditado. Todas as ações administrativas ficam registadas.
        </p>
      </section>
    </main>
  )
}
