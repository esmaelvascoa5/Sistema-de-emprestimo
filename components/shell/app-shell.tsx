'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboardIcon,
  FileTextIcon,
  HandshakeIcon,
  FileSignatureIcon,
  BanknoteIcon,
  AlarmClockIcon,
  GavelIcon,
  UsersIcon,
  IdCardIcon,
  LandmarkIcon,
  MapPinIcon,
  BarChart3Icon,
  CircleDollarSignIcon,
  BellIcon,
  MenuIcon,
  SearchIcon,
  LogOutIcon,
  UserRoundIcon,
  ChevronDownIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { BrandLockup } from '@/components/brand-mark'
import { RealtimeRefresh } from '@/components/shell/realtime-refresh'
import { BrowserNotifications } from '@/components/shell/browser-notifications'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { signOut } from '@/lib/auth-client'
import { initials } from '@/lib/format'

export type ShellCounts = {
  pedidos: number
  propostas: number
  pagamentos: number
  documentos: number
  contas: number
  ganhos: number
  atrasos: number
  notificacoes: number
}

type NavItem = {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  badge?: keyof ShellCounts
  tone?: 'warn' | 'bad'
}

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Operações',
    items: [
      { href: '/painel', label: 'Visão geral', icon: LayoutDashboardIcon },
      { href: '/pedidos', label: 'Pedidos', icon: FileTextIcon, badge: 'pedidos' },
      { href: '/propostas', label: 'Propostas', icon: HandshakeIcon, badge: 'propostas' },
      { href: '/contratos', label: 'Contratos', icon: FileSignatureIcon },
      { href: '/pagamentos', label: 'Pagamentos', icon: BanknoteIcon, badge: 'pagamentos' },
      { href: '/atrasos', label: 'Cobrança', icon: AlarmClockIcon, badge: 'atrasos', tone: 'bad' },
      { href: '/penalizacoes', label: 'Penalizações', icon: GavelIcon },
      { href: '/ganhos', label: 'Ganhos da plataforma', icon: CircleDollarSignIcon },
    ],
  },
  {
    title: 'Entidades',
    items: [
      { href: '/utilizadores', label: 'Utilizadores', icon: UsersIcon },
      { href: '/documentos', label: 'Documentos', icon: IdCardIcon, badge: 'documentos' },
      { href: '/bancos', label: 'Bancos e contas', icon: LandmarkIcon },
      { href: '/pedidos-contas', label: 'Pedidos de contas', icon: LandmarkIcon, badge: 'contas' },
      { href: '/localizacoes', label: 'Localizações', icon: MapPinIcon },
    ],
  },
  {
    title: 'Análise',
    items: [
      { href: '/relatorios', label: 'Relatórios', icon: BarChart3Icon },
    ],
  },
]

export type ShellUser = {
  name: string
  sobrenome: string
  email: string
  tipo: string
}

export function AppShell({
  user,
  counts,
  risk,
  children,
}: {
  user: ShellUser
  counts: ShellCounts
  risk: { rate: number; overdue: number }
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = React.useState(false)

  React.useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  return (
    <div className="min-h-dvh bg-background">
      <RealtimeRefresh />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <SidebarContent counts={counts} risk={risk} isActive={isActive} />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <Button variant="outline" size="icon" className="lg:hidden" aria-label="Abrir navegação" />
              }
            >
              <MenuIcon className="size-4" />
            </SheetTrigger>
            <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
              <SheetTitle className="sr-only">Navegação principal</SheetTitle>
              <SidebarContent counts={counts} risk={risk} isActive={isActive} />
            </SheetContent>
          </Sheet>

          <form action="/utilizadores" className="relative hidden w-full max-w-xs sm:block">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              type="search"
              placeholder="Procurar utilizador…"
              aria-label="Procurar utilizador"
              className="h-8 w-full rounded-lg border border-border bg-card pr-3 pl-8 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
            />
          </form>

          <div className="ml-auto flex items-center gap-1.5">
            <BrowserNotifications unread={counts.notificacoes} path="/notificacoes" />
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              render={<Link href="/notificacoes" />}
              aria-label={`Notificações${counts.notificacoes ? `: ${counts.notificacoes} por ler` : ''}`}
              className="relative"
            >
              <BellIcon className="size-4" />
              {counts.notificacoes > 0 && (
                <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground">
                  {counts.notificacoes > 99 ? '99+' : counts.notificacoes}
                </span>
              )}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<button type="button" className="flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 transition-colors hover:bg-muted" />}
                aria-label="Menu da conta"
              >
                <span className="flex size-8 items-center justify-center rounded-full border border-primary/40 bg-primary/10 font-display text-xs font-semibold text-primary">
                  {initials(user.name, user.sobrenome)}
                </span>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block text-sm font-medium">{user.name} {user.sobrenome.split(' ')[0]}</span>
                  <span className="block text-[11px] text-muted-foreground">Administrador</span>
                </span>
                <ChevronDownIcon className="hidden size-3.5 text-muted-foreground md:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{user.name} {user.sobrenome}</span>
                    <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuItem render={<Link href="/perfil" />}>
                    <UserRoundIcon className="size-4" />
                    O meu perfil
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={async () => {
                    await signOut()
                    window.location.href = '/entrar'
                  }}
                >
                  <LogOutIcon className="size-4" />
                  Terminar sessão
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}

function SidebarContent({
  counts,
  risk,
  isActive,
}: {
  counts: ShellCounts
  risk: { rate: number; overdue: number }
  isActive: (href: string) => boolean
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-sidebar-border px-4">
        <Link href="/painel" aria-label="ESM Credix — início">
          <BrandLockup />
        </Link>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-3" aria-label="Navegação principal">
        {NAV.map((group) => (
          <div key={group.title} className="mb-3">
            <p className="mb-1 px-2.5 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
              {group.title}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href)
                const badge = item.badge ? counts[item.badge] : 0
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                        active
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                      )}
                    >
                      {active && (
                        <span className="absolute top-1/2 -left-3 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                      )}
                      <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground group-hover:text-sidebar-foreground')} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {badge > 0 && (
                        <span
                          className={cn(
                            'inline-flex min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] leading-5 font-semibold tabular-nums',
                            item.tone === 'bad'
                              ? 'bg-destructive/15 text-destructive'
                              : 'bg-primary/15 text-primary',
                          )}
                        >
                          {badge}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Mora da carteira</span>
          <span className={cn('text-xs font-semibold tabular-nums', risk.rate > 10 ? 'text-destructive' : 'text-primary')}>
            {risk.rate.toFixed(1)}%
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full rounded-full transition-all', risk.rate > 10 ? 'bg-destructive' : 'bg-primary')}
            style={{ width: `${Math.min(100, Math.max(2, risk.rate * 4))}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          {risk.overdue === 0 ? 'Sem parcelas vencidas' : `${risk.overdue} ${risk.overdue === 1 ? 'parcela vencida' : 'parcelas vencidas'}`}
          <span className="float-right font-mono text-[10px] opacity-70">v1.0 · AOA</span>
        </p>
      </div>
    </div>
  )
}

