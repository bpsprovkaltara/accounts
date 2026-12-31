import { ArrowRight } from 'lucide-react'
import kinara from '@/assets/app-kinara.webp'
import menara from '@/assets/app-menara.webp'
import newReminder from '@/assets/app-new-reminder.webp'
import sigura from '@/assets/app-sigura.webp'
import suaraku from '@/assets/app-suaraku.webp'
import { logoOf } from './app-logo'
import { Lines } from './lines'

/** The picture behind the logo, by client ID. An app that is not here gets the lines of the card. */
const PICTURE: Partial<Record<string, string>> = { kinara, menara, suaraku, sigura, 'new-reminder': newReminder }

export function AppList({ apps }: { apps: { id: string; name: string; url: string; text: string | null; logo: string | null }[] }) {
  if (!apps.length) return <p className="rounded-2xl bg-white px-6 py-5 text-content-secondary">Belum ada aplikasi yang tersambung ke Accounts.</p>
  return (
    <ul className="stagger grid list-none gap-2.5 p-0">
      {apps.map(({ id, name, url, text, logo }) => (
        <li key={id} className="m-0">
          <a
            href={url}
            className="group grid h-21 grid-cols-[4.875rem_1fr_1.5rem] items-center gap-4 overflow-hidden rounded-[14px] bg-white pr-5.5 outline-none transition-[box-shadow,scale] duration-base ease-out hover:shadow-elevation-3 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:grid-cols-[5.75rem_1fr_1.5rem] lg:gap-5.5"
          >
            <span className="relative grid h-full place-items-center overflow-hidden">
              {PICTURE[id] ? <img src={PICTURE[id]} alt="" className="absolute size-full object-cover transition-transform duration-slower ease-out group-hover:scale-110" /> : <Lines className="h-full" />}
              {logoOf(id, logo) && <img src={logoOf(id, logo)} alt="" className="relative size-13 rounded-xl bg-white object-contain p-1.5 shadow-elevation-2" />}
            </span>
            <span>
              <b className="block text-[1.375rem] leading-tight font-bold tracking-tight">{name}</b>
              {text && <span className="line-clamp-2 text-[0.9375rem] leading-snug text-content-secondary">{text}</span>}
            </span>
            <ArrowRight aria-hidden="true" className="size-5.5 transition-transform duration-base ease-out group-hover:translate-x-1" />
          </a>
        </li>
      ))}
    </ul>
  )
}
