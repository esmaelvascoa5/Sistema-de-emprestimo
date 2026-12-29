import { sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { rows } from '@/lib/queries/raw'
import { PageHeader } from '@/components/page-header'
import {
  NotificationsModule,
  type NotificacaoRow,
  type NotifyUserOption,
} from '@/components/modules/notifications-module'

export const metadata = { title: 'Notificações' }

export default async function NotificacoesPage() {
  const admin = await requireAdmin()
  const [notificacoes, users] = await Promise.all([
    rows<NotificacaoRow>(sql`
      select id, titulo, mensagem, lida, data_criacao as data_criacao
      from notificacoes
      where usuario_id = ${admin.id}
      order by lida asc, data_criacao desc
    `),
    rows<NotifyUserOption>(sql`
      select id, name, sobrenome, email from \`user\` order by name, sobrenome
    `),
  ])

  const naoLidas = notificacoes.filter((n) => !n.lida).length

  return (
    <>
      <PageHeader
        eyebrow="Análise"
        title="Notificações"
        description={`Caixa de entrada da administração — ${naoLidas} ${naoLidas === 1 ? 'notificação por ler' : 'notificações por ler'} de ${notificacoes.length}. Pode também enviar comunicações aos utilizadores da plataforma.`}
      />
      <NotificationsModule rows={notificacoes} users={users} />
    </>
  )
}
