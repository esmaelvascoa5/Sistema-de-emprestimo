import { desc, eq } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { db } from '@/lib/db'
import { banco, pedidoContaBancaria, user } from '@/lib/db/schema'
import { PageHeader } from '@/components/page-header'
import { BankRequests } from '@/components/modules/bank-requests'

export const metadata = { title: 'Pedidos de contas bancárias' }

export default async function BankRequestsPage() {
  await requireAdmin()
  const requests = await db.select({
    id: pedidoContaBancaria.id, name: user.name, sobrenome: user.sobrenome,
    banco: banco.nome, estado: pedidoContaBancaria.estado, criadoEm: pedidoContaBancaria.criadoEm,
  }).from(pedidoContaBancaria).innerJoin(user, eq(user.id, pedidoContaBancaria.usuarioId))
    .innerJoin(banco, eq(banco.id, pedidoContaBancaria.bancoId)).orderBy(desc(pedidoContaBancaria.id))
  return <>
    <PageHeader eyebrow="Administração" title="Pedidos de contas bancárias" description="Consulte os documentos em Documentos e registe os dados emitidos pelo banco." />
    <BankRequests rows={requests} />
  </>
}
