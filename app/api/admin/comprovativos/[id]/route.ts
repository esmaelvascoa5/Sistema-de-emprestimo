import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { comprovativoRendimento } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/session'
import { decryptKycImage } from '@/lib/kyc-crypto'

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const id = Number((await context.params).id)
  if (!Number.isSafeInteger(id) || id < 1) return new Response(null, { status: 400 })
  const [row] = await db.select({ arquivo: comprovativoRendimento.arquivo })
    .from(comprovativoRendimento).where(eq(comprovativoRendimento.id, id)).limit(1)
  if (!row) return new Response(null, { status: 404 })
  try {
    const file = decryptKycImage(row.arquivo)
    return new Response(new Uint8Array(file.bytes), { headers: {
      'Content-Type': file.mimeType,
      'Cache-Control': 'private, no-store',
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return new Response(null, { status: 404 })
  }
}
