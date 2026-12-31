'use server'

import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { requireUser } from '@/lib/session'
import { fail, ok } from '@/lib/action-utils'

export async function saveProfilePhoto(image: string) {
  const me = await requireUser()
  if (typeof image !== 'string' || image.length > 60000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return fail('A imagem deve ser uma fotografia JPEG válida com até 60 KB.')
  }
  await db.update(user).set({ image, updatedAt: new Date() }).where(eq(user.id, me.id))
  return ok('Fotografia de perfil atualizada.')
}

export async function removeProfilePhoto() {
  const me = await requireUser()
  await db.update(user).set({ image: null, updatedAt: new Date() }).where(eq(user.id, me.id))
  return ok('Fotografia removida.')
}
