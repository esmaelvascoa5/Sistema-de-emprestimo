'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { sweetAlert } from '@/components/sweet-alert'
import { saveProfilePhoto, removeProfilePhoto } from '@/app/actions/profile-photo'

async function preparePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) throw new Error('Selecione uma imagem de até 12 MB.')
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Não foi possível preparar a imagem.')
    const side = Math.min(bitmap.width, bitmap.height)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 256, 256)
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256)
    for (const quality of [0.8, 0.65, 0.45, 0.25]) {
      const data = canvas.toDataURL('image/jpeg', quality)
      if (data.length <= 60000) return data
    }
    throw new Error('A imagem não pôde ser reduzida ao tamanho permitido.')
  } finally { bitmap.close() }
}

export function ProfilePhoto({ image, name }: { image: string | null; name: string }) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const input = React.useRef<HTMLInputElement>(null)
  async function change(file?: File) {
    if (!file || pending) return
    setPending(true)
    try {
      const result = await saveProfilePhoto(await preparePhoto(file))
      if (result.ok) { sweetAlert.success(result.message); router.refresh() } else sweetAlert.error(result.error)
    } catch (error) { sweetAlert.error(error instanceof Error ? error.message : 'Não foi possível guardar a fotografia.') }
    finally { setPending(false); if (input.current) input.current.value = '' }
  }
  async function remove() {
    setPending(true)
    try {
      const result = await removeProfilePhoto()
      if (result.ok) { sweetAlert.success(result.message); router.refresh() } else sweetAlert.error(result.error)
    } catch { sweetAlert.error('Não foi possível remover a fotografia.') } finally { setPending(false) }
  }
  return <section className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5">
    {image?.startsWith('data:image/jpeg;base64,') ? <img src={image} alt={`Fotografia de ${name}`} className="size-20 rounded-full object-cover" /> : <div className="flex size-20 items-center justify-center rounded-full bg-muted text-xl font-semibold">{name.slice(0, 1).toUpperCase()}</div>}
    <div><h2 className="font-semibold">Fotografia de perfil</h2><p className="mb-2 text-xs text-muted-foreground">Escolha uma imagem do dispositivo.</p>
      <div className="flex flex-wrap gap-2"><Button size="sm" disabled={pending} onClick={() => input.current?.click()}>Alterar fotografia</Button>{image && <Button size="sm" variant="outline" disabled={pending} onClick={() => void remove()}>Remover</Button>}</div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void change(e.target.files?.[0])} />
    </div>
  </section>
}
