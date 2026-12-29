import type { Metadata, Viewport } from 'next'
import { Inter, Sora } from 'next/font/google'
import './globals.css'
import { TabSession } from '@/components/auth/tab-session'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ensureSchema } from '@/lib/db/ensure'
import { getSession } from '@/lib/session'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const sora = Sora({ subsets: ['latin'], variable: '--font-sora', display: 'swap', weight: ['400', '500', '600', '700'] })

export const metadata: Metadata = {
  title: {
    default: 'Kixikila · Central de Operações',
    template: '%s · Kixikila',
  },
  description:
    'Painel administrativo do sistema de crédito colaborativo Kixikila: pedidos de empréstimo, propostas, contratos, pagamentos, cobrança e análise de risco em Angola.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f1' },
    { media: '(prefers-color-scheme: dark)', color: '#0d100f' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await ensureSchema()
  const session = await getSession()
  const userId = session?.user?.id ?? ''
  return (
    <html
      lang="pt-AO"
      suppressHydrationWarning
      data-user={userId}
      className={`${inter.variable} ${sora.variable} bg-background`}
    >
      <body className="font-sans min-h-dvh">
        <TabSession />
        <ThemeProvider>
          <TooltipProvider>
            {children}
            <Toaster position="top-right" richColors />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
