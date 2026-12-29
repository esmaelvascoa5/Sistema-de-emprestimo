'use server'

import { z } from 'zod'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { encryptKycImage } from '@/lib/kyc-crypto'
import { documento, session, user } from '@/lib/db/schema'
import { requireAdmin, requireUser } from '@/lib/session'
import { ok, fail, firstIssue, notify, notifyAdmins } from '@/lib/action-utils'
import { statusMeta } from '@/lib/status'
import type { ActionResult } from '@/components/action-button'

const schema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(['VALIDADO', 'REJEITADO']),
})

const numberCheckSchema = z.object({
  id: z.coerce.number().int().positive(),
  numeroLido: z.string().trim().max(191).optional().default(''),
})

function normalizeDocumentNumber(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export async function verifyDocumentNumber(input: z.infer<typeof numberCheckSchema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = numberCheckSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const [doc] = await db.select().from(documento).where(eq(documento.id, parsed.data.id))
  if (!doc) return fail('Documento não encontrado.')

  const numeroLido = parsed.data.numeroLido.trim()
  const numeroConfere = numeroLido
    ? normalizeDocumentNumber(numeroLido) === normalizeDocumentNumber(doc.numeroDocumento) ? 'CONFERE' : 'DIVERGE'
    : 'ILEGIVEL'
  await db.update(documento).set({ numeroLido: numeroLido || null, numeroConfere }).where(eq(documento.id, doc.id))
  if (numeroConfere === 'CONFERE') return ok('O número lido na imagem coincide com o número declarado.')
  if (numeroConfere === 'DIVERGE') return ok('O número lido não coincide. O documento continua pendente para revisão.')
  return ok('Documento marcado como ilegível. O documento continua pendente para revisão.')
}

export async function reviewDocument(input: z.infer<typeof schema>): Promise<ActionResult> {
  await requireAdmin()
  const parsed = schema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const { id, status } = parsed.data

  const [doc] = await db.select().from(documento).where(eq(documento.id, id))
  if (!doc) return fail('Documento não encontrado.')
  if (status === 'VALIDADO' && !doc.imageFront) {
    return fail('NÃ£o Ã© possÃ­vel validar sem a imagem da frente do documento.')
  }
  if (status === 'VALIDADO' && doc.tipoDocumento === 'BILHETE_IDENTIDADE' && !doc.imageTras) {
    return fail('Envie tambÃ©m a imagem do verso do Bilhete de Identidade antes de validar.')
  }
  if (status === 'VALIDADO' && doc.numeroConfere !== 'CONFERE') {
    return fail('Confira primeiro o número visível na imagem e confirme que corresponde ao número declarado.')
  }
  if (doc.status === status) return ok('O documento já se encontra nesse estado.')

  await db.transaction(async (tx) => {
    await tx
      .update(documento)
      .set({
        status,
        dataValidacao: status === 'VALIDADO' ? new Date().toISOString().slice(0, 10) : null,
      })
      .where(eq(documento.id, id))
    if (status === 'REJEITADO') {
      const utilizadorDocs = await tx
        .select({ status: documento.status })
        .from(documento)
        .where(eq(documento.usuarioId, doc.usuarioId))
      if (!utilizadorDocs.some((item) => item.status === 'VALIDADO')) {
        await tx.update(user).set({ status: 'PENDENTE', updatedAt: new Date() }).where(eq(user.id, doc.usuarioId))
        await tx.delete(session).where(eq(session.userId, doc.usuarioId))
      }
    }
    await notify(
      tx,
      doc.usuarioId,
      status === 'VALIDADO' ? 'Documento validado' : 'Documento rejeitado',
      `O documento ${statusMeta(doc.tipoDocumento).label} (n.º ${doc.numeroDocumento}) foi ${status === 'VALIDADO' ? 'validado' : 'rejeitado'} pela administração.`,
    )
  })

  return ok(status === 'VALIDADO' ? 'Documento validado.' : 'Documento rejeitado.')
}

const uploadSchema = z
  .object({
    frente: z.file().max(5_000_000, 'A imagem da frente deve ter até 5 MB.').mime(['image/jpeg', 'image/png', 'image/webp']).optional(),
    verso: z.file().max(5_000_000, 'A imagem do verso deve ter até 5 MB.').mime(['image/jpeg', 'image/png', 'image/webp']).optional(),
  })
  .refine((data) => Boolean(data.frente || data.verso), { message: 'Selecione pelo menos uma fotografia.' })

export async function uploadOwnDocumentImages(input: z.infer<typeof uploadSchema>): Promise<ActionResult> {
  const accountUser = await requireUser()
  const parsed = uploadSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))

  const [doc] = await db
    .select({ id: documento.id })
    .from(documento)
    .where(eq(documento.usuarioId, accountUser.id))
    .orderBy(desc(documento.id))
    .limit(1)
  if (!doc) return fail('Não existe um documento KYC associado à sua conta. Contacte a administração.')

  const asDataUrl = async (file?: File) => {
    if (!file || file.size === 0) return undefined
    return encryptKycImage(new Uint8Array(await file.arrayBuffer()), file.type)
  }
  const imageFront = await asDataUrl(parsed.data.frente)
  const imageTras = await asDataUrl(parsed.data.verso)

  await db.transaction(async (tx) => {
    await tx
      .update(documento)
      .set({
        ...(imageFront ? { imageFront } : {}),
        ...(imageTras ? { imageTras } : {}),
        numeroLido: null,
        numeroConfere: 'PENDENTE',
        status: 'PENDENTE',
        dataValidacao: null,
      })
      .where(eq(documento.id, doc.id))
    await tx.update(user).set({ status: 'PENDENTE', updatedAt: new Date() }).where(eq(user.id, accountUser.id))
    await tx.delete(session).where(eq(session.userId, accountUser.id))
    await notifyAdmins(
      tx,
      'Documentos KYC atualizados',
      `${accountUser.name} ${accountUser.sobrenome} enviou novas imagens de identificação. Reveja o documento no painel.`,
    )
    await notify(tx, accountUser.id, 'KYC em análise', 'Recebemos as novas imagens. A conta aguarda novamente a validação da administração.')
  })

  return ok('Imagens submetidas. A conta aguarda nova validação KYC.')
}
