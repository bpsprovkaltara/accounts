import { useState } from 'react'
import { bigButton } from './look'
import { post } from './post'
import { useReady } from './use-ready'
import { Alert, AlertDescription } from '@/ui/alert'
import { Button } from '@/ui/button'

export function GoogleButton() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = useReady()

  async function start() {
    setBusy(true)
    setError('')
    // The raw text: the server checks a signature over exactly this.
    const oauth_query = window.location.search.slice(1)
    const r = await post('/api/auth/sign-in/social', {
      provider: 'google',
      callbackURL: '/',
      ...(oauth_query && { oauth_query }),
    })
    if (r.ok && typeof r.body.url === 'string') return window.location.assign(r.body.url)
    setBusy(false)
    setError(
      r.status === 429 ? 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.'
      : r.status === 0 ? 'Tidak ada koneksi. Periksa internet Anda, lalu coba lagi.'
      : 'Halaman ini sudah kedaluwarsa. Buka lagi aplikasinya, lalu tekan Masuk.',
    )
  }

  return (
    <>
      <Button className={bigButton} onClick={start} loading={busy} disabled={!ready}>
        Masuk dengan Google
      </Button>
      {error && <Alert variant="danger"><AlertDescription className="text-content-primary">{error}</AlertDescription></Alert>}
    </>
  )
}
