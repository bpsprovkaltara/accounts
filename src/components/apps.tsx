import { useRouter } from '@tanstack/react-router'
import { useEffect, useState, useTransition } from 'react'
import { logoOf, readLogo } from './app-logo'
import { Confirm } from './confirm'
import { smallButton } from './look'
import { Message } from './message'
import { checkApps, newSecret, saveApp, turnApp } from '@/functions'
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'
import { cn } from '@/ui/utils'

const rowButton = `${smallButton} max-lg:px-3`

type App = { clientId: string; name: string; callback: string; on: boolean; hidden: boolean; text: string; logo: string | null }
type Form = Omit<App, 'on' | 'logo'> & { logo?: string | null }
type Ask = 'secret' | 'off' | 'on'

const QUESTION: Record<Ask, (name: string) => string> = {
  secret: (name) => `Buat secret baru untuk ${name}? Secret lama langsung berhenti, jadi login ${name} terputus sampai secret baru dipasang.`,
  off: (name) => `Matikan ${name}? Tidak ada yang bisa masuk ke ${name} lewat Accounts. Yang sudah masuk tetap bisa memakainya sampai sesinya habis.`,
  on: (name) => `Nyalakan ${name}? Pegawai bisa masuk ke ${name} lagi lewat Accounts.`,
}
const PROBLEM = {
  address: 'Alamat kembali harus lengkap dan diawali https://, misalnya https://aplikasi.contoh.id/api/auth/callback/accounts.',
  used: 'ID ini sudah dipakai aplikasi lain. Pilih ID lain, atau ubah aplikasi itu di daftar.',
  logo: 'Logo ini tidak bisa dipakai. Pilih gambar lain.',
  failed: 'Tidak berhasil. Muat ulang halaman ini, lalu coba lagi.',
}
type Problem = keyof typeof PROBLEM

export function Apps({ apps, publicUrl }: { apps: App[]; publicUrl: string }) {
  const router = useRouter()
  /** The app in the form: `new`, or the ID of the one that is changed. */
  const [open, setOpen] = useState<string | null>(null)
  const [asked, setAsked] = useState<{ what: Ask; app: App } | null>(null)
  const [fresh, setFresh] = useState<{ clientId: string; name: string; secret: string } | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [busy, start] = useTransition()

  /** Login pages that do not open, by client ID. */
  const [broken, setBroken] = useState<Record<string, number>>({})
  useEffect(() => {
    let left = false
    checkApps().then((found) => left || setBroken(found), () => {}) // only a hint: without it the page still works
    return () => void (left = true)
  }, [apps])

  const show = (form: string | null, question: typeof asked = null) => {
    setProblem(null)
    setOpen(form)
    setAsked(question)
  }
  const run = (work: () => Promise<Problem | undefined>) =>
    start(async () => {
      setProblem(null)
      try {
        const found = await work()
        if (found) return setProblem(found)
        show(null)
        await router.invalidate()
      } catch {
        setProblem('failed')
      }
    })
  const save = (add: boolean, form: Form) =>
    run(async () => {
      const { secret, problem: found } = await saveApp({ data: { add, ...form } })
      if (secret) setFresh({ ...form, secret })
      return found
    })
  const confirm = () =>
    run(async () => {
      if (!asked) return
      const { what, app } = asked
      if (what === 'secret') setFresh({ ...app, ...(await newSecret({ data: app.clientId })) })
      else await turnApp({ data: { clientId: app.clientId, on: what === 'on' } })
    })

  const message = problem && <Message className="mt-3.5">{PROBLEM[problem]}</Message>
  return (
    <section className="space-y-5">
      {fresh && <Secret key={fresh.secret} {...fresh} publicUrl={publicUrl} onDone={() => setFresh(null)} />}
      {open === 'new' ? (
        <div className="rounded-2xl bg-white px-4.5 py-5 lg:px-6">
          <h2 className="mb-4 text-[1.1875rem] font-semibold tracking-tight">Tambah aplikasi</h2>
          <AppForm busy={busy} onSave={(form) => save(true, form)} onCancel={() => show(null)} />
          {message}
        </div>
      ) : (
        !fresh && <Button className="h-13 rounded-xl px-7 text-[1.0625rem] font-semibold" onClick={() => show('new')}>Tambah aplikasi</Button>
      )}
      {apps.length === 0 && <p className="text-content-secondary">Belum ada aplikasi.</p>}
      {apps.length > 0 && (
        <ul className="stagger m-0 list-none divide-y divide-border rounded-2xl bg-white px-4.5 py-1 lg:px-6">
          {apps.map((app) => (
            <li key={app.clientId} className="m-0 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid min-w-0 flex-1 grid-cols-[3rem_1fr] gap-x-4 text-[0.96875rem] text-content-secondary max-lg:basis-full">
                  <Logo id={app.clientId} name={app.name} logo={app.logo} className="row-span-4 mt-1" />
                  <p className="text-[1.1875rem] font-semibold tracking-tight text-content-primary">
                    {app.name} {!app.on && <Badge variant="outline" className="text-[0.8125rem]">Mati</Badge>} {app.hidden && <Badge variant="outline" className="text-[0.8125rem]">Tidak di beranda</Badge>}
                  </p>
                  <p className="col-start-2 mt-0">ID: {app.clientId}</p>
                  <p className="col-start-2 mt-0 wrap-anywhere">{app.callback}</p>
                  {app.on && app.clientId in broken && (
                    <p className="col-start-2 mt-0 text-content-primary">
                      <i aria-hidden="true" className="mr-2 inline-block size-2.25 rounded-full bg-[#eb891b]" />
                      Halaman login tidak bisa dibuka ({broken[app.clientId] ? `menjawab ${broken[app.clientId]}` : 'tidak menjawab'})
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button className={rowButton} variant="tertiary" aria-label={`Ubah ${app.name}`} onClick={() => show(app.clientId)}>Ubah</Button>
                  <Button className={rowButton} variant="tertiary" aria-label={`Secret baru ${app.name}`} onClick={() => show(null, { what: 'secret', app })}>Secret baru</Button>
                  <Button className={rowButton} variant={app.on ? 'danger-outline' : 'tertiary'} aria-label={`${app.on ? 'Matikan' : 'Nyalakan'} ${app.name}`} onClick={() => show(null, { what: app.on ? 'off' : 'on', app })}>
                    {app.on ? 'Matikan' : 'Nyalakan'}
                  </Button>
                </div>
              </div>
              {open === app.clientId && (
                <div className="mt-4 lg:ml-16">
                  <AppForm app={app} busy={busy} onSave={(form) => save(false, form)} onCancel={() => show(null)} />
                  {message}
                </div>
              )}
              {asked?.app.clientId === app.clientId && (
                <>
                  <Confirm danger={asked.what !== 'on'} busy={busy} onNo={() => show(null)} onYes={confirm}>{QUESTION[asked.what](app.name)}</Confirm>
                  {message}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const input = 'h-13 rounded-xl bg-white px-4.5 text-[1.0625rem]'

function Logo({ id, name, logo, className }: { id: string; name: string; logo: string | null; className?: string }) {
  const src = logoOf(id, logo)
  const tile = cn('size-12 rounded-xl border border-border-subtle bg-white', className)
  return src ? <img src={src} alt="" className={cn(tile, 'object-contain p-1')} /> : <span aria-hidden="true" className={cn(tile, 'grid place-items-center bg-surface-sunken text-xl font-bold text-content-secondary')}>{name.slice(0, 1).toUpperCase()}</span>
}

function AppForm({ app, busy, onSave, onCancel }: {
  app?: App
  busy: boolean
  onSave: (form: Form) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState<Form>({
    clientId: app?.clientId ?? '', name: app?.name ?? '', callback: app?.callback ?? '', text: app?.text ?? '', hidden: app?.hidden ?? false,
  })
  const [noPicture, setNoPicture] = useState(false)
  const set = (change: Partial<Form>) => setForm((now) => ({ ...now, ...change }))
  const login = URL.parse('/login', form.callback)
  // The new picture, the one that is saved, or none.
  const shown = form.logo ? `data:image/webp;base64,${form.logo}` : form.logo === null ? null : (app?.logo ?? null)

  const choose = async (file: File | undefined) => {
    if (!file) return
    setNoPicture(false)
    await readLogo(file).then((logo) => set({ logo }), () => setNoPicture(true))
  }
  return (
    <form className="max-w-160 space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(form) }}>
      <div className="space-y-2">
        <Label htmlFor="nama" className="font-semibold">Nama</Label>
        <Input id="nama" className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} required maxLength={60} autoFocus autoComplete="off" />
      </div>
      {!app && (
        <div className="space-y-2">
          <Label htmlFor="id" className="font-semibold">ID aplikasi</Label>
          <Input id="id" className={input} value={form.clientId} onChange={(e) => set({ clientId: e.target.value.toLowerCase() })} required minLength={2} maxLength={40} pattern="[a-z0-9][a-z0-9\-]*" title="Huruf kecil, angka, dan tanda hubung" aria-describedby="id-ket" autoCapitalize="none" autoComplete="off" />
          <p id="id-ket" className="mt-0 text-[0.9375rem] text-content-secondary">Huruf kecil, angka, dan tanda hubung. Tidak bisa diubah nanti.</p>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="kembali" className="font-semibold">Alamat kembali (callback)</Label>
        <Input id="kembali" type="url" className={input} value={form.callback} onChange={(e) => set({ callback: e.target.value })} required maxLength={500} aria-describedby="kembali-ket" autoComplete="off" />
        <p id="kembali-ket" className="mt-0 text-[0.9375rem] wrap-anywhere text-content-secondary">
          Dari pembuat aplikasi, biasanya berakhiran /api/auth/callback/accounts. Halaman login aplikasi harus ada di {login ? login.href : '/login pada alamat yang sama'}.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="keterangan" className="font-semibold">Keterangan singkat (boleh kosong)</Label>
        <Input id="keterangan" className={input} value={form.text} onChange={(e) => set({ text: e.target.value })} maxLength={80} autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="logo" className="font-semibold">Logo (boleh kosong)</Label>
        <div className="flex flex-wrap items-center gap-3">
          <Logo id={form.clientId} name={form.name || '?'} logo={shown} />
          <input id="logo" type="file" accept="image/*" onChange={(e) => choose(e.target.files?.[0])} className="min-w-0 flex-1 text-[0.9375rem] file:mr-3 file:h-10.5 file:cursor-pointer file:rounded-[9px] file:border file:border-solid file:border-border-default file:bg-white file:px-4 file:font-semibold" />
          {shown && <Button type="button" variant="link" className="text-[0.9375rem]" onClick={() => set({ logo: null })}>Hapus logo</Button>}
        </div>
        {noPicture && <Message>{PROBLEM.logo}</Message>}
      </div>
      <label className="flex items-center gap-3 text-base">
        <input type="checkbox" className="size-5 accent-primary" checked={!form.hidden} onChange={(e) => set({ hidden: !e.target.checked })} />
        Tampilkan di beranda semua pegawai
      </label>
      <div className="flex gap-2">
        <Button type="submit" className={smallButton} loading={busy}>Simpan</Button>
        <Button className={smallButton} variant="tertiary" onClick={onCancel} type="button">Batal</Button>
      </div>
    </form>
  )
}

// Outside the component, so it runs once and not after every click.
const focus = (element: HTMLElement | null) => element?.focus()

/** The only moment the secret can be read. */
function Secret({ clientId, name, secret, publicUrl, onDone }: { clientId: string; name: string; secret: string; publicUrl: string; onDone: () => void }) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const settings = `ACCOUNTS_URL=${publicUrl}\nACCOUNTS_CLIENT_ID=${clientId}\nACCOUNTS_CLIENT_SECRET=${secret}`
  return (
    <section aria-labelledby="secret" className="animate-page-in rounded-2xl border-2 border-primary bg-white px-4.5 py-5 lg:px-6">
      <h2 id="secret" tabIndex={-1} ref={focus} className="text-[1.1875rem] font-semibold tracking-tight outline-none">Secret untuk {name}</h2>
      <p className="mt-1 max-w-[62ch] text-[0.96875rem] text-content-secondary">Hanya tampil sekali. Pasang ketiga baris ini di environment variable aplikasi (namanya bisa berbeda di tiap aplikasi), lalu deploy ulang aplikasinya. Jangan kirim lewat grup percakapan.</p>
      <pre className="mt-3.5 rounded-xl bg-surface-sunken px-4.5 py-3.5 text-[0.9375rem] wrap-anywhere whitespace-pre-wrap">{settings}</pre>
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <Button className={smallButton} onClick={() => navigator.clipboard.writeText(settings).then(() => setCopied(true), () => setCopied(false))}>Salin</Button>
        <Button className={smallButton} variant="tertiary" onClick={onDone}>Sudah disimpan, tutup</Button>
        <span role="status" className="text-[0.9375rem]">{copied === null ? '' : copied ? 'Tersalin.' : 'Tidak bisa menyalin. Pilih teksnya, lalu salin sendiri.'}</span>
      </div>
    </section>
  )
}
