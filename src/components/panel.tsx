import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Lines } from './lines'
import { useReady } from './use-ready'
import { cn } from '@/ui/utils'

/** One question or message on a hanging staff card: the login and everything around it. It fits one screen. */
export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  // On the first page of a visit the card comes down. From another page it travels here, and only swings.
  const ready = useReady()
  const [first] = useState(!ready)
  return (
    <div className="fit wall flex min-h-dvh flex-col items-center px-5.5 pt-(--top)">
      <div className={cn('hang carry-card w-full max-w-120 [@media(height<46rem)]:max-w-140', first ? 'drop' : 'swing')}>
        <main className="id-card min-h-[min(41.25rem,calc(100dvh-var(--top)-var(--bottom)))] pt-(--blue)">
          <Lines className="h-(--blue) rounded-t-[inherit]" />
          <header className="absolute inset-x-0 top-0 px-6 pt-[calc(var(--blue)*0.16)] text-white sm:px-11">
            <p className="head text-[calc(var(--title)*0.8)]">Accounts</p>
            <p className="low:hidden mt-1 text-[1.1875rem] leading-tight font-bold tracking-tight [font-stretch:84%] sm:[font-stretch:100%]">BPS Provinsi Kalimantan Utara</p>
          </header>
          <div className="grid gap-(--gap) px-6 *:my-0 pt-1.5 pb-[calc(var(--gap)*1.6)] text-(length:--text) leading-[1.45] text-content-secondary sm:px-11">
            <h1 className="head text-(length:--title) text-content-primary">{title}</h1>
            {children}
          </div>
        </main>
      </div>
      <footer className="mt-auto flex h-(--bottom) items-center whitespace-nowrap text-[0.9375rem] font-medium max-sm:text-[0.8125rem]">
        <span className="low:inline mr-4 hidden">BPS Provinsi Kalimantan Utara</span>
        <Link to="/privasi" viewTransition className="underline underline-offset-4">Kebijakan privasi</Link>
      </footer>
    </div>
  )
}
