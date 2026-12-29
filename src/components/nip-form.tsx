import { useEffect, useRef, useState } from 'react'
import { CarryOn } from './carry-on'
import { bigButton, bigInput, bigLabel } from './look'
import { Message } from './message'
import { Panel } from './panel'
import { post } from './post'
import { turnOver } from './turn-over'
import { useReady } from './use-ready'
import { Button } from '@/ui/button'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'

const OFFLINE = 'Tidak ada koneksi. Periksa internet Anda, lalu coba lagi.'

/** Returns to the app that asked for the login, or to the home page when nobody did. */
async function goOn(): Promise<string | undefined> {
  const oauth_query = window.location.search.slice(1)
  const r = oauth_query
    ? await post('/api/auth/oauth2/continue', { postLogin: true, oauth_query })
    : { ok: true, status: 200, body: { url: '/' } }
  if (r.ok && typeof r.body.url === 'string') {
    window.location.assign(r.body.url)
    return
  }
  return r.status === 0 ? OFFLINE : 'Akun Anda sudah terhubung. Buka lagi aplikasinya, lalu tekan Masuk.'
}

export function Continue() {
  const [message, setMessage] = useState('')
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    void goOn().then((text) => text && setMessage(text))
  }, [])
  return <p role="status">{message || 'Membuka aplikasi…'}</p>
}

/** The check mark of a finished card. The next page is already on its way, so nothing waits for it. */
function Done() {
  return (
    <>
      {/* Lets the browser carry the card on to the home page. */}
      <CarryOn />
      <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="size-16">
        <circle cx="32" cy="32" r="28" pathLength="1" stroke="#68b92e" className="draw-now origin-center -rotate-90" />
        <path d="M20 33l8.5 8.5L45 24" pathLength="1" stroke="#0c2340" className="draw-now" style={{ '--order': 1 } as React.CSSProperties} />
      </svg>
    </>
  )
}

/** The card with both questions: first the NIP, then the code. `children` go under them. What went wrong takes the
    place of the explanation, so the card keeps its size. */
export function NipForm({ children }: { children: React.ReactNode }) {
  const [step, setStep] = useState<'nip' | 'kode' | 'selesai'>('nip')
  const [nip, setNip] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const ready = useReady()

  // The fields keep their own text, so what was typed before the page was ready is not lost.
  const typed = (event: React.FormEvent<HTMLFormElement>, field: string) =>
    String(new FormData(event.currentTarget).get(field) ?? '').replace(/\s/g, '')

  async function sendNip(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const digits = typed(event, 'nip')
    setNip(digits)
    if (!/^\d{18}$/.test(digits)) return setError('NIP terdiri dari 18 angka.')
    setBusy(true)
    const r = await post('/api/nip/kirim', { nip: digits })
    setBusy(false)
    if (r.ok) return turnOver(() => setStep('kode'))
    if (r.status === 409 || r.status === 401) return window.location.reload()
    setError(
      r.status === 429 ? 'Terlalu sering meminta kode. Coba lagi nanti, atau hubungi tim Kepegawaian.'
      : r.status === 0 ? OFFLINE
      : 'Terjadi kesalahan. Coba lagi.',
    )
  }

  async function sendCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const kode = typed(event, 'kode')
    setBusy(true)
    const r = await post('/api/nip/kode', { kode })
    if (r.ok) {
      setStep('selesai')
      return setError((await goOn()) ?? '')
    }
    setBusy(false)
    if (r.status === 401) return window.location.reload()
    setError(r.status === 0 ? OFFLINE : 'Kode salah atau sudah tidak berlaku.')
  }

  if (step === 'selesai')
    return (
      <Panel title="Akun terhubung">
        {!error && <Done />}
        <p role="status">{error || 'Berhasil terhubung. Membuka aplikasi…'}</p>
        {children}
      </Panel>
    )

  if (step === 'nip')
    return (
      <Panel title="Hubungkan dengan data pegawai">
        <form onSubmit={sendNip} className="grid gap-(--gap) *:my-0" noValidate>
          {error ? <Message id="pesan">{error}</Message> : <p>Cukup sekali saja. Kami mengirim kode ke nomor WhatsApp Anda yang terdaftar di Kepegawaian.</p>}
          <div className="space-y-1.5">
            <Label htmlFor="nip" className={bigLabel}>NIP (18 angka)</Label>
            <Input
              id="nip" name="nip" key="nip" inputMode="numeric" autoComplete="off" className={bigInput} defaultValue={nip} autoFocus
              aria-invalid={!!error} aria-describedby={error ? 'pesan' : undefined}
            />
          </div>
          <Button type="submit" className={bigButton} loading={busy} disabled={!ready}>Kirim kode</Button>
        </form>
        {children}
      </Panel>
    )

  return (
    <Panel title="Masukkan kode">
      <form onSubmit={sendCode} className="grid gap-(--gap) *:my-0" noValidate>
        {error ? <Message id="pesan">{error}</Message> : (
          <p role="status">
            Jika NIP <span className="tabular-nums text-content-primary">{nip}</span> terdaftar dan belum terhubung, kode sudah
            dikirim lewat WhatsApp. Berlaku 5 menit.
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="kode" className={bigLabel}>Kode dari WhatsApp (6 angka)</Label>
          <Input
            id="kode" name="kode" key="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus
            className={`${bigInput} tracking-[0.3em]`}
            aria-invalid={!!error} aria-describedby={error ? 'pesan' : undefined}
          />
        </div>
        <Button type="submit" className={bigButton} loading={busy}>Hubungkan</Button>
        <p>
          Kode tidak datang? Periksa NIP Anda. Jika nomor Anda sudah berganti, hubungi tim Kepegawaian.{' '}
          <Button variant="link" className="inline h-auto p-0 text-[length:inherit] leading-[inherit] text-content-primary underline" onClick={() => turnOver(() => { setStep('nip'); setError('') })}>Ubah NIP atau minta kode baru</Button>
        </p>
      </form>
      {children}
    </Panel>
  )
}
