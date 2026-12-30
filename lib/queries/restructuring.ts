import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { contratoEmprestimo, pedidoReestruturacao, user } from '@/lib/db/schema'

export async function getRestructuringRequests(actorId: string, isAdmin: boolean) {
  return db.select({
    id: pedidoReestruturacao.id,
    contratoId: pedidoReestruturacao.contratoId,
    numeroContrato: contratoEmprestimo.numeroContrato,
    usuarioId: pedidoReestruturacao.usuarioId,
    nome: user.name,
    sobrenome: user.sobrenome,
    motivo: pedidoReestruturacao.motivo,
    estado: pedidoReestruturacao.estado,
    resposta: pedidoReestruturacao.resposta,
    criadoEm: pedidoReestruturacao.criadoEm,
  }).from(pedidoReestruturacao)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, pedidoReestruturacao.contratoId))
    .innerJoin(user, eq(user.id, pedidoReestruturacao.usuarioId))
    .where(and(inArray(pedidoReestruturacao.estado, ['PENDENTE', 'EM_NEGOCIACAO']), ...(isAdmin ? [] : [eq(contratoEmprestimo.usuarioDinhId, actorId)])))
}

export async function getDevedorRestructuringRequests(userId: string) {
  return db.select({
    id: pedidoReestruturacao.id,
    contratoId: pedidoReestruturacao.contratoId,
    numeroContrato: contratoEmprestimo.numeroContrato,
    motivo: pedidoReestruturacao.motivo,
    estado: pedidoReestruturacao.estado,
    resposta: pedidoReestruturacao.resposta,
  }).from(pedidoReestruturacao)
    .innerJoin(contratoEmprestimo, eq(contratoEmprestimo.id, pedidoReestruturacao.contratoId))
    .where(eq(pedidoReestruturacao.usuarioId, userId))
}
