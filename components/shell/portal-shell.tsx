'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboardIcon,
  FileTextIcon,
  HandshakeIcon,
  FileSignatureIcon,
  BanknoteIcon,
  BellIcon,
  MessageSquareWarningIcon,
  MenuIcon,
  LogOutIcon,
  UserRoundIcon,
  LandmarkIcon,
  CalendarClockIcon,
  ChevronDownIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { BrandLockup } from '@/components/brand-mark'
import { RealtimeRefresh } from '@/components/shell/realtime-refresh'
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

export type PortalRole = 'DEVEDOR' | 'CREDOR'

export type PortalCounts = {
  propostas: number
  notificacoes: number
}

type NavItem = {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  badge?: keyof PortalCounts
  exact?: boolean
}

const NAV: Record<PortalRole, { title: string; items: NavItem[] }[]> = {
  DEVEDOR: [
    {
      title: 'Crédito',
      items: [
        { href: '/devedor', label: 'Visão geral', icon: LayoutDashboardIcon, exact: true },
        { href: '/devedor/pedidos', label: 'Meus pedidos', icon: FileTextIcon },
        { href: '/devedor/propostas', label: 'Propostas recebidas', icon: HandshakeIcon, badge: 'propostas' },
        { href: '/devedor/contratos', label: 'Contratos', icon: FileSignatureIcon },
        { href: '/devedor/pagamentos', label: 'Pagamentos', icon: BanknoteIcon },
        { href: '/devedor/relatorios', label: 'Relatórios', icon: FileTextIcon },
      ],
    },
    {
      title: 'Conta',
      items: [
        { href: '/devedor/notificacoes', label: 'Notificações', icon: BellIcon, badge: 'notificacoes' },
        { href: '/devedor/perfil', label: 'O meu perfil', icon: UserRoundIcon },
      ],
    },
  ],
  CREDOR: [
    {
      title: 'Investimentos',
      items: [
        { href: '/credor', label: 'Visão geral', icon: LayoutDashboardIcon, exact: true },
        { href: '/credor/pedidos', label: 'Oportunidades', icon: LandmarkIcon },
        { href: '/credor/propostas', label: 'As minhas propostas', icon: HandshakeIcon, badge: 'propostas' },
        { href: '/credor/contratos', label: 'Investimentos', icon: FileSignatureIcon },
        { href: '/credor/reestruturacoes', label: 'Reestruturações', icon: MessageSquareWarningIcon },
        { href: '/credor/extensoes', label: 'Extensões de vencimento', icon: CalendarClockIcon },
        { href: '/credor/pagamentos', label: 'Pagamentos recebidos', icon: BanknoteIcon },
        { href: '/credor/relatorios', label: 'Relatórios', icon: FileTextIcon },
      ],
    },
    {
      title: 'Conta',
      items: [
        { href: '/credor/notificacoes', label: 'Notificações', icon: BellIcon, badge: 'notificacoes' },
        { href: '/credor/perfil', label: 'O meu perfil', icon: UserRoundIcon },
      ],
    },
  ],
}

const ROLE_LABEL: Record<PortalRole, string> = {
  DEVEDOR: 'Devedor',
  CREDOR: 'Credor',
}

const ROLE_TAGLINE: Record<PortalRole, string> = {
  DEVEDOR: 'Pedidos, propostas e prestações',
  CREDOR: 'Oportunidades, propostas e retornos',
}

export type PortalShellUser = {
  name: string
  sobrenome: string
  email: string
}

export function PortalShell({
  user,
  role,
  counts,
  children,
}: {
  user: PortalShellUser
  role: PortalRole
  counts: PortalCounts
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = React.useState(false)

  React.useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)

  const home = role === 'DEVEDOR' ? '/devedor' : '/credor'
  const notificationsHref = `${home}/notificacoes`
  const profileHref = `${home}/perfil`

  return (
    <div className="min-h-dvh bg-background">
      <RealtimeRefresh />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <SidebarContent role={role} counts={counts} isActive={isActive} />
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
              <SidebarContent role={role} counts={counts} isActive={isActive} />
            </SheetContent>
          </Sheet>

          <p className="hidden text-sm text-muted-foreground sm:block">
            Painel do <span className="font-medium text-foreground">{ROLE_LABEL[role].toLowerCase()}</span>
          </p>

          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              render={<Link href={notificationsHref} />}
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
                render={
                  <button
                    type="button"
                    className="flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 transition-colors hover:bg-muted"
                  />
                }
                aria-label="Menu da conta"
              >
                <span className="flex size-8 items-center justify-center rounded-full border border-primary/40 bg-primary/10 font-display text-xs font-semibold text-primary">
                  {initials(user.name, user.sobrenome)}
                </span>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block text-sm font-medium">
                    {user.name} {user.sobrenome.split(' ')[0]}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">{ROLE_LABEL[role]}</span>
                </span>
                <ChevronDownIcon className="hidden size-3.5 text-muted-foreground md:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">
                      {user.name} {user.sobrenome}
                    </span>
                    <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuItem render={<Link href={profileHref} />}>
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

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  )
}

function SidebarContent({
  role,
  counts,
  isActive,
}: {
  role: PortalRole
  counts: PortalCounts
  isActive: (item: NavItem) => boolean
}) {
  const home = role === 'DEVEDOR' ? '/devedor' : '/credor'
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-sidebar-border px-4">
        <Link href={home} aria-label="ESM Credix — início">
          <BrandLockup />
        </Link>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-3" aria-label="Navegação principal">
        {NAV[role].map((group) => (
          <div key={group.title} className="mb-3">
            <p className="mb-1 px-2.5 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
              {group.title}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = isActive(item)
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
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          active ? 'text-primary' : 'text-muted-foreground group-hover:text-sidebar-foreground',
                        )}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {badge > 0 && (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-md bg-primary/15 px-1.5 text-[11px] leading-5 font-semibold text-primary tabular-nums">
                          {badge > 99 ? '99+' : badge}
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

      <div className="border-t border-sidebar-border px-4 py-3">
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
          {ROLE_LABEL[role]}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{ROLE_TAGLINE[role]}</p>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground/70">v1.0 · AOA</p>
      </div>
    </div>
  )
}
