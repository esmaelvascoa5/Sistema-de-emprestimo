import Link from 'next/link'
import {
  ArrowRightIcon,
  BanknoteIcon,
  FileSignatureIcon,
  HandshakeIcon,
  LandmarkIcon,
  TrendingUpIcon,
} from 'lucide-react'
import { requireCredor } from '@/lib/session'
import {
  getCredorContratos,
  getCredorOportunidades,
  getCredorPropostas,
  getCredorResumo,
  getUserNotifications,
} from '@/lib/queries/portal'
import { PageHeader } from '@/components/page-header'
import { StatCard } from '@/components/portal/stat-card'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { formatDate, formatDateTime, formatKz, fullName } from '@/lib/format'

export default async function CredorHomePage() {
  const me = await requireCredor()
  const [resumo, oportunidades, propostas, contratos, notificacoes] = await Promise.all([
    getCredorResumo(me.id),
    getCredorOportunidades(me.id),
    getCredorPropostas(me.id),
    getCredorContratos(me.id),
    getUserNotifications(me.id),
  ])

  const minhasPropostas = propostas.slice(0, 4)
  const meusContratos = contratos.slice(0, 3)
  const semAtividade = propostas.length === 0 && contratos.length === 0

  return (
    <>
      <PageHeader
        eyebrow="Painel do credor"
        title={`Olá, ${me.name}`}
        description="Encontre pedidos de empréstimo em aberto, acompanhe propostas, investimentos e retornos recebidos."
        actions={
          <Button nativeButton={false} render={<Link href="/credor/pedidos" />}>
            <LandmarkIcon className="size-4" />
            Ver oportunidades
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Oportunidades em aberto"
          value={resumo.oportunidades}
          hint={resumo.oportunidades > 0 ? 'Pedidos a aguardar propostas' : 'Sem pedidos disponíveis'}
          icon={<LandmarkIcon className="size-3.5" />}
        />
        <StatCard
          label="Propostas pendentes"
          value={resumo.propostas_pendentes}
          hint={resumo.propostas_pendentes > 0 ? 'A aguardar resposta dos devedores' : 'Sem propostas em aberto'}
          icon={<HandshakeIcon className="size-3.5" />}
          tone={resumo.propostas_pendentes > 0 ? 'primary' : 'default'}
        />
        <StatCard
          label="Total investido"
          value={formatKz(resumo.total_investido)}
          hint={`${resumo.contratos_ativos} ${resumo.contratos_ativos === 1 ? 'contrato ativo' : 'contratos ativos'}`}
          icon={<FileSignatureIcon className="size-3.5" />}
        />
        <StatCard
          label="Recebido até agora"
          value={formatKz(resumo.total_recebido)}
          hint={`${formatKz(resumo.total_a_receber)} a receber no total`}
          icon={<BanknoteIcon className="size-3.5" />}
          tone="primary"
        />
      </div>

      {semAtividade && (
        <section className="mt-6 rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <TrendingUpIcon className="size-5" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold">Comece a investir em pedidos reais</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
            Consulte os pedidos de empréstimo submetidos por devedores e apresente uma proposta com as condições que
            pretende oferecer.
          </p>
          <Button className="mt-5" nativeButton={false} render={<Link href="/credor/pedidos" />}>
            Explorar oportunidades
            <ArrowRightIcon className="size-4" />
          </Button>
        </section>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <h2 className="font-display text-base font-semibold">As minhas propostas</h2>
            <Button variant="ghost" size="xs" nativeButton={false} render={<Link href="/credor/propostas" />}>
              Ver todas
            </Button>
          </div>
          {minhasPropostas.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">Ainda não apresentou propostas.</p>
          ) : (
            <ul className="divide-y divide-border">
              {minhasPropostas.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.finalidade}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {fullName(p)} · {formatKz(p.valor_oferecido)} em {p.quantidade_parcelas}x
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <h2 className="font-display text-base font-semibold">Investimentos</h2>
            <Button variant="ghost" size="xs" nativeButton={false} render={<Link href="/credor/contratos" />}>
              Ver todos
            </Button>
          </div>
          {meusContratos.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              Os contratos criados a partir das suas propostas aceites aparecem aqui.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {meusContratos.map((c) => (
                <li key={c.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium">{c.numero_contrato}</p>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fullName({ name: c.devedor_nome, sobrenome: c.devedor_sobrenome })} · contribuído{' '}
                    {formatKz(c.meu_contribuido)} · recebido {formatKz(c.meu_recebido)}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${c.n_parcelas ? (c.pagas / c.n_parcelas) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {notificacoes.length > 0 && (
        <section className="mt-6 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <h2 className="font-display text-base font-semibold">Atividade recente</h2>
            <Button variant="ghost" size="xs" nativeButton={false} render={<Link href="/credor/notificacoes" />}>
              Notificações
            </Button>
          </div>
          <ul className="divide-y divide-border">
            {notificacoes.slice(0, 3).map((n) => (
              <li key={n.id} className="px-5 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-medium">{n.titulo}</p>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {formatDateTime(n.data_criacao)}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.mensagem}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
