import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { CarryOn } from './carry-on'
import { Lines } from './lines'
import { SwitchAccount } from './switch-account'
import { useReady } from './use-ready'
import { cn } from '@/ui/utils'

const TAB =
  'flex h-10.5 items-center rounded-[9px] px-3 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:h-11.5 ' +
  'max-[24rem]:px-1.5 max-[24rem]:text-[0.9375rem] max-lg:bg-primary max-lg:text-white max-lg:aria-[current=page]:bg-white max-lg:aria-[current=page]:text-content-primary lg:hover:bg-primary/10 lg:aria-[current=page]:bg-primary lg:aria-[current=page]:text-white aria-[current=page]:carry-marker'

/** The pages behind the login: the card with the menu hangs on the left, and becomes a blue header on a phone. */
export function Inside({ title, note, card, menu, below, children }: {
  title: string
  note: string
  /** What the card says above and below the menu; not shown on a phone. */
  card: React.ReactNode
  below?: React.ReactNode
  menu: { to: '/' | '/admin' | '/aplikasi' | '/kejadian' | '/masuk'; text: string }[]
  children: React.ReactNode
}) {
  // It swings when you come in, not every time you use the menu.
  const ready = useReady()
  const [first] = useState(!ready)
  return (
    <div className="min-h-dvh [--top:clamp(2.75rem,13.5dvh,7.5rem)] lg:grid lg:grid-cols-[23.75rem_minmax(0,1fr)]">
      <header className={cn('max-lg:relative max-lg:overflow-hidden lg:wall lg:px-10 lg:pt-(--top) lg:pb-10', menu.length ? 'max-lg:h-38' : 'max-lg:h-28')}>
        <CarryOn />
        <div className={cn('lg:hang lg:carry-card lg:sticky lg:top-(--top) lg:[--cast:115px] lg:[--strap:192px]', first && 'lg:swing')}>
          <div className="lg:id-card lg:min-h-[min(35rem,calc(100dvh-var(--top)-2.5rem))]">
            <Lines className="h-full lg:h-[clamp(10.5rem,24dvh,13.75rem)] lg:rounded-t-[inherit]" />
            <div className="relative px-5 pt-4.5 text-white lg:h-[clamp(11rem,24.5dvh,13.75rem)] lg:px-6.5 lg:pt-[clamp(1.5rem,4.4dvh,2.5rem)]">
              <p className="head text-[1.625rem] lg:text-3xl">Accounts</p>
              <p className="mt-2 text-[1.1875rem] leading-tight font-bold tracking-tight max-lg:hidden">BPS Provinsi<br />Kalimantan Utara</p>
            </div>
            <div className="relative max-lg:hidden lg:px-6.5 lg:pt-3">{card}</div>
            {menu.length > 0 && (
              <nav aria-label="Menu" className="relative flex gap-1 max-lg:mt-3 max-lg:px-4 lg:mt-4 lg:flex-col lg:px-3.5">
                {menu.map(({ to, text }) => <Link key={to} to={to} activeOptions={{ exact: true }} viewTransition={{ types: ['menu'] }} className={TAB}>{text}</Link>)}
              </nav>
            )}
            {below && <div className="relative mt-5 px-6.5 pb-6 max-lg:hidden">{below}</div>}
          </div>
        </div>
      </header>
      <div className="carry-page flex flex-col bg-background px-5 pt-5 pb-7 lg:px-14 lg:pt-13 lg:pb-10">
        <main className="animate-page-in">
          <h1 className="head mb-0 text-[2.75rem] text-content-primary lg:text-6xl">{title}</h1>
          <p className="mt-2 mb-5 text-[1.0625rem] text-content-secondary lg:mb-7">{note}</p>
          {children}
        </main>
        <footer className="mt-auto pt-8 text-[0.9375rem]">
          <Link to="/privasi" viewTransition className="underline underline-offset-4">Kebijakan privasi</Link>
        </footer>
      </div>
    </div>
  )
}

const Mine = ({ email }: { email: string }) => (
  <>
    <SwitchAccount email={email} />
    <Link to="/riwayat" viewTransition className="mt-2 inline-block text-[0.96875rem] text-content-primary underline underline-offset-4">Riwayat masuk</Link>
  </>
)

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
      below={<Mine email={me.email} />}
      menu={me.admin ? [{ to: '/', text: 'Beranda' }, { to: '/admin', text: 'Pegawai' }, { to: '/aplikasi', text: 'Aplikasi' }, { to: '/kejadian', text: 'Kejadian' }] : []}
    >
      {page.children}
      <div className="mt-6 lg:hidden"><Mine email={me.email} /></div>
    </Inside>
  )
}
