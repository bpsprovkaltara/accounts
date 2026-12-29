import Link from 'next/link'
import { buttonVariants } from '@/ui/button-variants'
import { Panel } from '../panel'

const TEXT: Record<string, string> = {
  account_not_linked: 'Email akun Google ini sudah dipakai oleh akun lain. Hubungi tim Kepegawaian.',
  access_denied: 'Anda membatalkan masuk dengan Google.',
}

export default async function Gagal({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams
  return (
    <Panel title="Belum berhasil masuk">
      <p className="text-body-sm text-content-secondary">
        {(typeof error === 'string' && Object.hasOwn(TEXT, error) && TEXT[error]) || 'Buka lagi aplikasinya, lalu tekan Masuk. Jika tetap gagal, hubungi tim Kepegawaian.'}
      </p>
      <Link href="/masuk" className={buttonVariants({ variant: 'tertiary', size: 'lg', className: 'w-full' })}>
        Ke halaman masuk
      </Link>
    </Panel>
  )
}
