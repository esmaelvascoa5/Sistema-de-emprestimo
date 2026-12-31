import { desc, eq, inArray } from 'drizzle-orm'
import { requireAdmin } from '@/lib/session'
import { db } from '@/lib/db'
import { banco, comprovativoRendimento, documento, pedidoContaBancaria, user } from '@/lib/db/schema'
import { PageHeader } from '@/components/page-header'
import { BankRequests } from '@/components/modules/bank-requests'

export const metadata = { title: 'Pedidos de contas bancárias' }

export default async function BankRequestsPage() {
  await requireAdmin()
  const requests = await db.select({
    id: pedidoContaBancaria.id, usuarioId: user.id, name: user.name, sobrenome: user.sobrenome,
    banco: banco.nome, estado: pedidoContaBancaria.estado, criadoEm: pedidoContaBancaria.criadoEm,
  }).from(pedidoContaBancaria).innerJoin(user, eq(user.id, pedidoContaBancaria.usuarioId))
    .innerJoin(banco, eq(banco.id, pedidoContaBancaria.bancoId)).orderBy(desc(pedidoContaBancaria.id))
  const ids = [...new Set(requests.map((request) => request.usuarioId))]
  const identities = ids.length ? await db.select({
    id: documento.id, usuarioId: documento.usuarioId, tipo: documento.tipoDocumento,
    numero: documento.numeroDocumento, status: documento.status,
  }).from(documento).where(inArray(documento.usuarioId, ids)).orderBy(desc(documento.id)) : []
  const proofs = ids.length ? await db.select({
    id: comprovativoRendimento.id, usuarioId: comprovativoRendimento.usuarioId,
    tipo: comprovativoRendimento.tipo, status: comprovativoRendimento.status, pedidoId: comprovativoRendimento.pedidoId,
  }).from(comprovativoRendimento).where(inArray(comprovativoRendimento.usuarioId, ids))
    .orderBy(desc(comprovativoRendimento.id)) : []
  return <>
    <PageHeader eyebrow="Administração" title="Pedidos de contas bancárias" description="Consulte os documentos do titular e registe a conta simulada." />
    <BankRequests rows={requests.map((request) => ({
      ...request,
      identities: identities.filter((doc) => doc.usuarioId === request.usuarioId),
      proofs: proofs.filter((doc) => doc.usuarioId === request.usuarioId && doc.pedidoId === null),
    }))} />
  </>
}
