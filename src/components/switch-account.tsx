import { post } from './post'
import { Button } from '@/ui/button'

export function SwitchAccount({ email }: { email: string }) {
  async function leave() {
    await post('/api/auth/sign-out', {})
    window.location.assign(`/masuk${window.location.search}`)
  }
  return (
    <div className="border-t border-border-subtle pt-[var(--gap,1rem)] text-[length:var(--text,0.96875rem)] leading-normal text-content-secondary">
      <p className="wrap-anywhere">
        Masuk sebagai {email}{' '}
        <Button variant="link" className="inline h-auto p-0 text-[length:inherit] leading-[inherit] text-content-primary underline" onClick={leave}>Pakai akun Google lain</Button>
      </p>
    </div>
  )
}
