import { useState, useTransition } from 'react'
import { smallButton } from './look'
import { Message } from './message'
import { events } from '@/functions'
import { Button } from '@/ui/button'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'

const LABEL: Record<string, string> = {
  code_sent: 'Kode dikirim',
  code_not_sent: 'Kode tidak dikirim',
  code_guessed: 'Kode salah 5 kali',
  linked: 'Akun terhubung',
  notice_not_sent: 'Pemberitahuan tidak terkirim',
  access_ended: 'Akses ditutup',
  admin_login: 'Admin masuk',
  admin_added: 'Admin ditambah',
  admin_removed: 'Admin dihapus',
  link_reset: 'Hubungan direset',
  app_saved: 'Aplikasi disimpan',
  app_secret: 'Secret aplikasi diganti',
  app_on: 'Aplikasi dinyalakan',
  app_off: 'Aplikasi dimatikan',
}
export const REASON: Record<string, string> = {
  nip_wrong: 'NIP bukan 18 angka',
  nip_shared: 'NIP dipakai dua pegawai',
  already_linked: 'sudah terhubung dengan akun lain',
  no_number: 'nomor WhatsApp kosong di Menara',
  number_shared: 'nomor WhatsApp dipakai dua pegawai',
  limit: 'sudah 3 kode dalam satu jam',
  total_limit: 'sudah 100 kode dalam satu jam untuk semua pegawai',
  '400 unknown_user': 'nomor belum dikenal New Reminder',
  new_reminder_unreachable: 'New Reminder tidak bisa dihubungi',
}

/** The color of the dot: green for a new link, orange for something to look at, red for the end of access. */
const DOT: Partial<Record<string, string>> = {
  linked: 'bg-[#68b92e]',
  code_not_sent: 'bg-[#eb891b]',
  code_guessed: 'bg-[#eb891b]',
  notice_not_sent: 'bg-[#eb891b]',
  access_ended: 'bg-destructive',
  app_off: 'bg-destructive',
}

type Event = { id: string; at: string; action: string; detail: string | null; oleh: string | null; tentang: string | null }

const field = 'h-13 w-full rounded-xl bg-white px-4.5 text-[1.0625rem]'

/** The events with a search above them. `first` is what the page loaded; everything after that is asked for here. */
export function Events({ first }: { first: { log: Event[]; more: boolean } }) {
  const [text, setText] = useState('')
  const [action, setAction] = useState('')
  /** What the list below was asked with; the fields may have changed since. */
  const [asked, setAsked] = useState({ text: '', action: '' })
  // Until something is asked, what the page loaded: that can be refreshed while this is open.
  const [found, setFound] = useState<typeof first | null>(null)
  const { log, more } = found ?? first
  const [failed, setFailed] = useState(false)
  const [busy, start] = useTransition()

  const load = (filter: typeof asked, before?: string) =>
    start(async () => {
      setFailed(false)
      try {
        const next = await events({ data: { ...filter, before } })
        setFound({ log: before ? [...log, ...next.log] : next.log, more: next.more })
        setAsked(filter)
      } catch {
        setFailed(true)
      }
    })
  return (
    <section className="space-y-5">
      <form className="grid items-end gap-2.5 lg:max-w-220 lg:grid-cols-[1fr_17rem_auto]" onSubmit={(e) => { e.preventDefault(); load({ text, action }) }}>
        <div className="space-y-2">
          <Label htmlFor="cari" className="font-semibold">Cari nama atau aplikasi</Label>
          <Input id="cari" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} autoComplete="off" className={field} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="jenis" className="font-semibold">Jenis kejadian</Label>
          <select id="jenis" value={action} onChange={(e) => setAction(e.target.value)} className={`${field} border border-input outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}>
            <option value="">Semua</option>
            {Object.entries(LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <Button type="submit" className="h-13 rounded-xl px-7 text-[1.0625rem] font-semibold" loading={busy}>Cari</Button>
      </form>
      {failed && <Message>Tidak berhasil. Muat ulang halaman ini, lalu coba lagi.</Message>}
      <EventList log={log} empty={asked.text || asked.action ? 'Tidak ada kejadian yang cocok.' : undefined} />
      {more && <Button className={smallButton} variant="tertiary" loading={busy} onClick={() => load(asked, log.at(-1)?.id)}>Tampilkan yang lebih lama</Button>}
    </section>
  )
}

export function EventList({ log, empty = 'Belum ada kejadian.' }: { log: Event[]; empty?: string }) {
  if (!log.length) return <p role="status" className="rounded-2xl bg-white px-6 py-5 text-content-secondary">{empty}</p>
  return (
    <ul className="stagger @container m-0 list-none divide-y divide-border rounded-2xl bg-white px-4.5 py-1 lg:px-6">
      {log.map(({ id, at, action, detail, oleh, tentang }) => (
        <li key={id} className="m-0 py-3.5">
          <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-[0.96875rem] text-content-secondary @2xl:grid-cols-[10.5rem_1.3fr_1fr_1fr]">
            <b className="font-semibold text-content-primary">
              <i aria-hidden="true" className={`mr-2.5 inline-block size-2.25 rounded-full ${DOT[action] ?? 'bg-[#9fb0be]'}`} />
              {LABEL[action] ?? action}
            </b>
            <span className="tabular-nums @2xl:order-first">{at}</span>
            <span className="text-content-primary @max-2xl:pl-4.75">{tentang ?? '–'}</span>
            <span className="@max-2xl:text-right">oleh {oleh ?? 'Sistem'}</span>
            {detail && <span className="wrap-anywhere @max-2xl:col-span-2 @max-2xl:pl-4.75 @2xl:col-start-2 @2xl:col-end-5">{REASON[detail] ?? detail}</span>}
          </div>
        </li>
      ))}
    </ul>
  )
}
