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
const REASON: Record<string, string> = {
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

export function EventList({ log }: { log: Event[] }) {
  if (!log.length) return <p className="rounded-2xl bg-white px-6 py-5 text-content-secondary">Belum ada kejadian.</p>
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
