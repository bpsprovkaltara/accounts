import { useRouter } from '@tanstack/react-router'
import { useState, useTransition } from 'react'
import { type Change, change, search } from '@/functions'
import { Alert, AlertDescription } from '@/ui/alert'
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { Card } from '@/ui/card'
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
      await router.invalidate() // the list of events
      setFound(await search({ data: text }))
    })

  return (
    <section className="space-y-3">
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setAsked(null); find() }}>
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="cari">Cari pegawai (nama atau NIP, minimal 3 huruf)</Label>
          <Input id="cari" value={text} onChange={(e) => setText(e.target.value)} minLength={3} required autoComplete="off" />
        </div>
        <Button type="submit" loading={busy && !asked}>Cari</Button>
      </form>
      {failed && <Alert variant="danger"><AlertDescription className="text-content-primary">Tidak berhasil. Muat ulang halaman ini, lalu coba lagi.</AlertDescription></Alert>}
      {found?.length === 0 && <p role="status" className="text-body-sm text-content-secondary">Tidak ada pegawai yang cocok.</p>}
      {found?.map((person) => (
        <Card key={person.menaraId} variant="surface" className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 text-body-sm">
              <p className="font-medium text-content-primary">
                {person.nama} {person.admin && <Badge>Admin</Badge>} {person.status !== 'AKTIF' && <Badge variant="outline">{person.status}</Badge>}
              </p>
              <p className="tabular-nums text-content-secondary">{person.nip}</p>
              <p className="break-all text-content-secondary">
                {person.google ?? (person.adaNomor ? 'Belum terhubung' : 'Belum terhubung, nomor WhatsApp kosong di Menara')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {person.google && <Button size="sm" variant="danger-outline" onClick={() => setAsked({ what: 'reset', person })}>Reset akun</Button>}
              {person.menaraId !== me && (
                <Button size="sm" variant="tertiary" onClick={() => setAsked({ what: person.admin ? 'hapus' : 'tambah', person })}>
                  {person.admin ? 'Hapus admin' : 'Jadikan admin'}
                </Button>
              )}
            </div>
          </div>
          {asked?.person.menaraId === person.menaraId && (
            <div role="alertdialog" aria-label="Konfirmasi" className="space-y-3 rounded-lg bg-surface-sunken p-3 text-body-sm">
              <p>{QUESTION[asked.what](person.nama)}</p>
              <div className="flex gap-2">
                <Button size="sm" autoFocus variant="tertiary" onClick={() => setAsked(null)}>Batal</Button>
                <Button size="sm" variant={asked.what === 'tambah' ? 'default' : 'destructive'} loading={busy} onClick={confirm}>Ya, lanjutkan</Button>
              </div>
            </div>
          )}
        </Card>
      ))}
    </section>
  )
}
