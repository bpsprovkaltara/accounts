import { Link } from '@tanstack/react-router'
import { useState, useTransition } from 'react'
import { Confirm } from './confirm'
import { smallButton } from './look'
import { Message } from './message'
import { leaveEverywhere } from '@/functions'
import { Button } from '@/ui/button'

export function Logins({ logins }: { logins: { id: string; at: string; device: string }[] }) {
  const [asked, setAsked] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, start] = useTransition()
  const leave = () =>
    start(async () => {
      setFailed(false)
      try {
        await leaveEverywhere()
        window.location.assign('/')
      } catch {
        setFailed(true)
      }
    })
  return (
    <section className="space-y-5">
      <Link to="/" viewTransition className="underline underline-offset-4">Kembali ke beranda</Link>
      {logins.length === 0 && <p className="mt-5 rounded-2xl bg-white px-6 py-5 text-content-secondary">Belum ada catatan. Login berikutnya akan tampil di sini.</p>}
      {logins.length > 0 && (
        <ul className="stagger m-0 mt-5 list-none divide-y divide-border rounded-2xl bg-white px-4.5 py-1 lg:px-6">
          {logins.map(({ id, at, device }) => (
            <li key={id} className="m-0 flex flex-wrap justify-between gap-x-6 py-3.5">
              <b className="font-semibold">{device}</b> <span className="tabular-nums text-content-secondary">{at}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 rounded-2xl bg-white px-4.5 py-5 lg:px-6">
        <p className="max-w-[62ch] text-[0.96875rem] text-content-secondary">Ada login yang tidak Anda kenal? Keluar dari semua perangkat, lalu amankan akun Google Anda dan hubungi tim Kepegawaian.</p>
        {asked ? (
          <div className="lg:-ml-7">
            <Confirm danger busy={busy} onNo={() => setAsked(false)} onYes={leave}>
              Keluar dari Accounts di semua perangkat, termasuk yang ini? Aplikasi yang sudah terbuka tetap terbuka sampai sesinya habis, paling lama 12 jam.
            </Confirm>
          </div>
        ) : (
          <Button className={`${smallButton} mt-3.5`} variant="danger-outline" onClick={() => setAsked(true)}>Keluar dari semua perangkat</Button>
        )}
        {failed && <Message className="mt-3.5">Tidak berhasil. Muat ulang halaman ini, lalu coba lagi.</Message>}
      </div>
    </section>
  )
}
