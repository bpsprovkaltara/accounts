import { post } from './post'
import { Button } from '@/ui/button'

export function SwitchAccount({ email }: { email: string }) {
  async function leave() {
    await post('/api/auth/sign-out', {})
    window.location.assign(`/masuk${window.location.search}`)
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
