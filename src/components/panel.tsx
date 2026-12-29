import { Link } from '@tanstack/react-router'
import { Lines } from './lines'

/** One question or message on a hanging staff card: the login and everything around it. */
export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="wall flex min-h-screen flex-col items-center px-5.5 pt-26 pb-9 sm:pt-35">
      <main className="id-card min-h-157 w-full max-w-120 sm:min-h-165">
        <Lines className="h-42 rounded-t-[inherit] sm:h-49" />
        <header className="relative px-6 pt-5 text-white sm:px-11 sm:pt-8.5">
          <p className="head text-[1.8125rem] sm:text-[2.125rem]">Accounts</p>
          <p className="mt-1.5 text-[1.1875rem] leading-tight font-bold tracking-tight [font-stretch:84%] sm:[font-stretch:100%]">BPS Provinsi Kalimantan Utara</p>
        </header>
        <div className="mt-22 space-y-4.5 px-6 pb-8 text-[1.03125rem] text-content-secondary sm:mt-24 sm:px-11 sm:pb-10">
          <h1 className="head mb-3 text-4xl text-content-primary sm:text-[2.75rem]">{title}</h1>
          {children}
        </div>
      </main>
      <footer className="mt-auto pt-8 text-[0.9375rem] font-medium">
        <Link to="/privasi" className="underline underline-offset-4">Kebijakan privasi</Link>
      </footer>
    </div>
  )
}
