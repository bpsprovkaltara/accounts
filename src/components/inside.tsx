import { Link } from '@tanstack/react-router'
import { Lines } from './lines'
import { SwitchAccount } from './switch-account'
import { cn } from '@/ui/utils'

const TAB =
  'flex h-10.5 items-center rounded-[9px] px-3 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:h-11.5 ' +
  'max-lg:bg-primary max-lg:text-white max-lg:aria-[current=page]:bg-white max-lg:aria-[current=page]:text-content-primary lg:hover:bg-primary/10 lg:aria-[current=page]:bg-primary lg:aria-[current=page]:text-white'

/** The pages behind the login: the card with the menu hangs on the left, and becomes a blue header on a phone. */
export function Inside({ title, note, card, menu, below, children }: {
  title: string
  note: string
  /** What the card says above and below the menu; not shown on a phone. */
  card: React.ReactNode
  below?: React.ReactNode
  menu: { to: '/' | '/admin' | '/kejadian' | '/masuk'; text: string }[]
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[23.75rem_minmax(0,1fr)]">
      <header className={cn('max-lg:relative max-lg:overflow-hidden lg:wall lg:px-10 lg:pt-30 lg:pb-24', menu.length ? 'max-lg:h-38' : 'max-lg:h-28')}>
        <div className="[--card-size:0.74] lg:id-card lg:sticky lg:top-30 lg:min-h-140">
          <Lines className="h-full lg:h-55 lg:rounded-t-[inherit]" />
          <div className="relative px-5 pt-4.5 text-white lg:h-55 lg:px-6.5 lg:pt-10">
            <p className="head text-[1.625rem] lg:text-3xl">Accounts</p>
            <p className="mt-2 text-[1.1875rem] leading-tight font-bold tracking-tight max-lg:hidden">BPS Provinsi<br />Kalimantan Utara</p>
          </div>
          <div className="relative max-lg:hidden lg:px-6.5 lg:pt-3">{card}</div>
          {menu.length > 0 && (
            <nav aria-label="Menu" className="relative flex gap-1 max-lg:mt-3 max-lg:px-4 lg:mt-4 lg:flex-col lg:px-3.5">
              {menu.map(({ to, text }) => <Link key={to} to={to} activeOptions={{ exact: true }} className={TAB}>{text}</Link>)}
            </nav>
          )}
          {below && <div className="relative mt-5 px-6.5 pb-6 max-lg:hidden">{below}</div>}
        </div>
      </header>
      <div className="flex flex-col px-5 pt-5 pb-7 lg:px-14 lg:pt-13 lg:pb-10">
        <main>
          <h1 className="head mb-0 text-[2.75rem] text-content-primary lg:text-6xl">{title}</h1>
          <p className="mt-2 mb-5 text-[1.0625rem] text-content-secondary lg:mb-7">{note}</p>
          {children}
        </main>
        <footer className="mt-auto pt-8 text-[0.9375rem]">
          <Link to="/privasi" className="underline underline-offset-4">Kebijakan privasi</Link>
        </footer>
      </div>
    </div>
  )
}

/** The same frame with the visitor's own card in it. */
export function MyPage({ me, ...page }: {
  me: { nama: string; email: string; admin: boolean }
  title: string
  note: string
  children: React.ReactNode
}) {
  return (
    <Inside
      {...page}
      card={<p className="head text-[1.6875rem]">{me.nama}</p>}
      below={<SwitchAccount email={me.email} />}
      menu={me.admin ? [{ to: '/', text: 'Beranda' }, { to: '/admin', text: 'Pegawai' }, { to: '/kejadian', text: 'Kejadian' }] : []}
    >
      {page.children}
      <div className="mt-6 lg:hidden"><SwitchAccount email={me.email} /></div>
    </Inside>
  )
}
