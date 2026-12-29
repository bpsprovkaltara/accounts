import { Link, createFileRoute } from '@tanstack/react-router'
import { bigLink } from '@/components/look'
import { Panel } from '@/components/panel'

const TEXT: Record<string, string> = {
  account_not_linked: 'Email akun Google ini sudah dipakai oleh akun lain. Hubungi tim Kepegawaian.',
  access_denied: 'Anda membatalkan masuk dengan Google.',
}

export const Route = createFileRoute('/gagal')({ component: Gagal })

function Gagal() {
  const { error }: { error?: unknown } = Route.useSearch()
  return (
    <Panel title="Belum berhasil masuk">
      <p>
        {(typeof error === 'string' && Object.hasOwn(TEXT, error) && TEXT[error]) || 'Buka lagi aplikasinya, lalu tekan Masuk. Jika tetap gagal, hubungi tim Kepegawaian.'}
      </p>
      <Link to="/masuk" viewTransition className={bigLink}>Ke halaman masuk</Link>
    </Panel>
  )
}
