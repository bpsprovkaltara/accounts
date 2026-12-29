import { Link } from '@tanstack/react-router'
import { Card } from '@/ui/card'

/** The one card every page of the login shows. */
export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <header className="text-center">
        <p className="font-display text-3xl font-semibold text-brand-primary">Accounts</p>
        <p className="mt-1 text-body-sm text-content-secondary">BPS Provinsi Kalimantan Utara</p>
      </header>
      <Card variant="surface" className="space-y-5 p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-content-primary">{title}</h1>
        {children}
      </Card>
      <footer className="text-center text-body-sm text-content-secondary">
        <Link to="/privasi" className="underline">Kebijakan privasi</Link>
      </footer>
    </main>
  )
}
