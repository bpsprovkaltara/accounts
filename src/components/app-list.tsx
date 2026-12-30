import { ArrowRight } from 'lucide-react'
import kinara from '@/assets/app-kinara.webp'
import menara from '@/assets/app-menara.webp'
import newReminder from '@/assets/app-new-reminder.webp'
import sigura from '@/assets/app-sigura.webp'
import suaraku from '@/assets/app-suaraku.webp'
import { Lines } from './lines'

/** By client ID, as given to `bun cli.js app`. An app that is not here gets the lines of the card. */
const KNOWN: Partial<Record<string, { picture: string; text: string }>> = {
  kinara: { picture: kinara, text: 'Kinerja dan aktivitas' },
  menara: { picture: menara, text: 'Kepegawaian' },
  suaraku: { picture: suaraku, text: 'Tiket dan usulan' },
  sigura: { picture: sigura, text: 'Peta dan data spasial' },
  'new-reminder': { picture: newReminder, text: 'Pengingat WhatsApp, khusus pengelola' },
}

export function AppList({ apps }: { apps: { id: string; name: string; url: string }[] }) {
  if (!apps.length) return <p className="rounded-2xl bg-white px-6 py-5 text-content-secondary">Belum ada aplikasi yang tersambung ke Accounts.</p>
  return (
    <ul className="stagger grid list-none gap-2.5 p-0">
      {apps.map(({ id, name, url }) => (
        <li key={id} className="m-0">
          <a
            href={url}
            className="group grid h-21 grid-cols-[4.875rem_1fr_1.5rem] items-center gap-4 overflow-hidden rounded-[14px] bg-white pr-5.5 outline-none transition-[box-shadow,scale] duration-base ease-out hover:shadow-elevation-3 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:grid-cols-[5.75rem_1fr_1.5rem] lg:gap-5.5"
          >
            <span className="relative h-full overflow-hidden">{KNOWN[id] ? <img src={KNOWN[id].picture} alt="" className="size-full object-cover transition-transform duration-slower ease-out group-hover:scale-110" /> : <Lines className="h-full" />}</span>
            <span>
              <b className="block text-[1.375rem] leading-tight font-bold tracking-tight">{name}</b>
              {KNOWN[id] && <span className="text-[0.9375rem] text-content-secondary">{KNOWN[id].text}</span>}
            </span>
            <ArrowRight aria-hidden="true" className="size-5.5 transition-transform duration-base ease-out group-hover:translate-x-1" />
          </a>
        </li>
      ))}
    </ul>
  )
}
