import { REASON } from './event-list'

type Counts = { total: number; linked: number; blocked: { menaraId: string; nama: string; why: string }[]; syncedAt: string | null }

/** How many pegawai have linked an account, and who cannot do it until Menara is corrected. */
export function Overview({ total, linked, blocked, syncedAt }: Counts) {
  const facts: [string, string][] = [
    [`${linked} dari ${total}`, 'pegawai sudah menghubungkan akun Google'],
    [String(blocked.length), 'belum bisa terhubung karena datanya di Menara'],
    [syncedAt ?? 'Belum pernah', 'data terakhir diambil dari Menara (WITA)'],
  ]
  return (
    <section aria-label="Ringkasan" className="mb-7 rounded-2xl bg-white px-4.5 py-5 lg:px-6">
      <dl className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {facts.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-[0.96875rem] leading-snug text-content-secondary">{label}</dt>
            <dd className="m-0 text-[1.375rem] font-bold tracking-tight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {blocked.length > 0 && (
        <details className="mt-4 border-t border-border pt-3.5 text-[0.96875rem]">
          <summary className="cursor-pointer rounded font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">Lihat yang perlu diperbaiki di Menara</summary>
          <ul className="m-0 mt-2 list-none divide-y divide-border p-0">
            {blocked.map(({ menaraId, nama, why }) => (
              <li key={menaraId} className="m-0 flex flex-wrap justify-between gap-x-6 py-2">
                <span>{nama}</span> <span className="text-content-secondary">{REASON[why] ?? why}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
