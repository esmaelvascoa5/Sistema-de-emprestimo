import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { documento } from '@/lib/db/schema'
import { sessionFromHeaders } from '@/lib/session-request'
import { decryptKycImage } from '@/lib/kyc-crypto'

export async function GET(request: Request, context: { params: Promise<{ id: string; side: string }> }) {
  const session = await sessionFromHeaders(request.headers)
  const accountUser = session?.user as { tipo?: string; status?: string } | undefined
  if (accountUser?.tipo !== 'ADMIN' || accountUser.status !== 'ATIVO') {
    return new Response('Não autorizado.', { status: 401, headers: { 'Cache-Control': 'no-store' } })
  }

  const { id: rawId, side } = await context.params
  const id = Number(rawId)
  if (!Number.isSafeInteger(id) || id < 1 || (side !== 'front' && side !== 'back')) {
    return new Response('Pedido inválido.', { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  const [row] = await db
    .select({ image: side === 'front' ? documento.imageFront : documento.imageTras })
    .from(documento)
    .where(eq(documento.id, id))
  if (!row?.image) return new Response('Imagem não encontrada.', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  let image: ReturnType<typeof decryptKycImage>
  try {
    image = decryptKycImage(row.image)
  } catch {
    return new Response('Imagem não encontrada.', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  }

  return new Response(image.bytes, {
    headers: {
      'Content-Type': image.mimeType,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    },
  })
}
