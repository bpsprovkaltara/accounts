import { useRouter } from '@tanstack/react-router'
import { useState, useTransition } from 'react'
import { smallButton } from './look'
import { Message } from './message'
import { type Change, change, search } from '@/functions'
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'

type Person = Awaited<ReturnType<typeof search>>[number]

const QUESTION: Record<Change, (nama: string) => string> = {
  reset: (nama) => `Lepas akun Google dari ${nama}? Pegawai ini harus menghubungkan akunnya lagi dengan kode WhatsApp.`,
  tambah: (nama) => `Jadikan ${nama} admin?`,
  hapus: (nama) => `Hapus ${nama} dari daftar admin?`,
}

export function People({ me }: { me: string }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [found, setFound] = useState<Person[] | null>(null)
  const [asked, setAsked] = useState<{ what: Change; person: Person } | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, start] = useTransition()

  const run = (work: () => Promise<void>) =>
    start(async () => {
      setFailed(false)
      try {
        await work()
      } catch {
        setFailed(true)
      }
    })
  const find = () => run(async () => setFound(await search({ data: text })))
  const confirm = () =>
    run(async () => {
      if (!asked) return
      await change({ data: { what: asked.what, menaraId: asked.person.menaraId } })
      setAsked(null)
      await router.invalidate() // the page with the events
      setFound(await search({ data: text }))
    })

  return (
    <section className="space-y-5">
      <form className="flex max-w-160 items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); setAsked(null); find() }}>
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor="cari" className="leading-snug font-semibold">Cari pegawai (nama atau NIP, minimal 3 huruf)</Label>
          <Input id="cari" value={text} onChange={(e) => setText(e.target.value)} minLength={3} required autoComplete="off" className="h-13 rounded-xl bg-white px-4.5 text-[1.0625rem]" />
        </div>
        <Button type="submit" className="h-13 rounded-xl px-7 text-[1.0625rem] font-semibold" loading={busy && !asked}>Cari</Button>
      </form>
      {failed && <Message>Tidak berhasil. Muat ulang halaman ini, lalu coba lagi.</Message>}
      {found?.length === 0 && <p role="status" className="animate-page-in text-content-secondary">Tidak ada pegawai yang cocok.</p>}
      {!!found?.length && (
        <ul className="stagger m-0 list-none divide-y divide-border rounded-2xl bg-white px-4.5 py-1 lg:px-6">
          {found.map((person) => (
            <li key={person.menaraId} className="m-0 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid min-w-0 flex-1 grid-cols-[0.75rem_1fr] gap-x-4 text-[0.96875rem] text-content-secondary max-lg:basis-full">
                  <i aria-hidden="true" className={`size-3 self-center rounded-full border-2 transition-colors duration-slow ${person.google ? 'border-[#4b8c1d] bg-[#68b92e]' : 'border-[#8b9bab]'}`} />
                  <p className="text-[1.1875rem] font-semibold tracking-tight text-content-primary">
                    {person.nama} {person.admin && <Badge className="animate-in fade-in-0 zoom-in-90 text-[0.8125rem] duration-base ease-out">Admin</Badge>} {person.status !== 'AKTIF' && <Badge variant="outline" className="text-[0.8125rem]">{person.status}</Badge>}
                  </p>
                  <p className="col-start-2 mt-0 tabular-nums">{person.nip}</p>
                  <p className="col-start-2 mt-0 wrap-anywhere">
                    {person.google ?? (person.adaNomor ? 'Belum terhubung' : 'Belum terhubung, nomor WhatsApp kosong di Menara')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 max-lg:pl-7">
                  {person.google && <Button className={smallButton} variant="danger-outline" onClick={() => setAsked({ what: 'reset', person })}>Reset akun</Button>}
                  {person.menaraId !== me && (
                    <Button className={smallButton} variant="tertiary" onClick={() => setAsked({ what: person.admin ? 'hapus' : 'tambah', person })}>
                      {person.admin ? 'Hapus admin' : 'Jadikan admin'}
                    </Button>
                  )}
                </div>
              </div>
              {asked?.person.menaraId === person.menaraId && (
                <div role="alertdialog" aria-label="Konfirmasi" className="animate-in fade-in-0 slide-in-from-top-1 duration-base ease-out mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-surface-sunken px-4.5 py-3.5 text-[0.96875rem] lg:ml-7">
                  <p className="max-w-[52ch]">{QUESTION[asked.what](person.nama)}</p>
                  <div className="flex gap-2">
                    <Button className={smallButton} autoFocus variant="tertiary" onClick={() => setAsked(null)}>Batal</Button>
                    <Button className={smallButton} variant={asked.what === 'tambah' ? 'default' : 'destructive'} loading={busy} onClick={confirm}>Ya, lanjutkan</Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
