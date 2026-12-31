import type { Metadata, Viewport } from 'next'
import './globals.css'
import { TabSession } from '@/components/auth/tab-session'
import { ThemeProvider } from '@/components/theme-provider'
import { SweetAlertHost } from '@/components/sweet-alert'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ensureSchema } from '@/lib/db/ensure'
import { getSession } from '@/lib/session'

export const metadata: Metadata = {
  title: {
    default: 'ESM Credix · Central de Operações',
    template: '%s · ESM Credix',
  },
  description:
    'Painel administrativo ESM Credix para pedidos de empréstimo, propostas, contratos, pagamentos, cobrança e análise de risco em Angola.',
}

// Every page depends on the session and live database state, so nothing can be prerendered at build time.
export const dynamic = 'force-dynamic'

export const viewport: Viewport = {
  themeColor: '#0d100f',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PHASE !== 'phase-production-build') {
    await ensureSchema()
  }
  const session = await getSession()
  const userId = session?.user?.id ?? ''
  return (
    <html
      lang="pt-AO"
      suppressHydrationWarning
      data-user={userId}
      className="dark bg-background"
    >
      <body className="font-sans min-h-dvh">
        <TabSession />
        <ThemeProvider>
          <TooltipProvider>
            {children}
            <SweetAlertHost />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
