'use client'

import { useRouter } from 'next/navigation'
import { post } from './post'
import { Button } from '@/ui/button'

export function SwitchAccount({ email }: { email: string }) {
  const router = useRouter()
  async function leave() {
    await post('/api/auth/sign-out', {})
    router.push(`/masuk${window.location.search}`)
  }
  return (
    <div className="border-t border-border-subtle pt-4 text-body-sm text-content-secondary">
      <p className="break-all">Masuk sebagai {email}</p>
      <Button variant="link" className="h-9 px-0 underline" onClick={leave}>
        Pakai akun Google lain
      </Button>
    </div>
  )
}
