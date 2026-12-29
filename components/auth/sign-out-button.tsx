'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2Icon, LogOutIcon } from 'lucide-react'
import { signOut } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'

export function SignOutButton({
  variant = 'ghost',
  className,
  showIcon = true,
}: {
  variant?: 'ghost' | 'outline' | 'default'
  className?: string
  showIcon?: boolean
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function handleSignOut() {
    setPending(true)
    await signOut()
    router.replace('/entrar')
    router.refresh()
  }

  return (
    <Button variant={variant} className={className} onClick={handleSignOut} disabled={pending}>
      {pending ? <Loader2Icon className="size-4 animate-spin" /> : showIcon ? <LogOutIcon className="size-4" /> : null}
      Terminar sessão
    </Button>
  )
}
