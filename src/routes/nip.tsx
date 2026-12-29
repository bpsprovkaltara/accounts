import { Link, createFileRoute } from '@tanstack/react-router'
import { Continue, NipForm } from '@/components/nip-form'
import { Panel } from '@/components/panel'
import { SwitchAccount } from '@/components/switch-account'
import { nipPage } from '@/functions'
import { buttonVariants } from '@/ui/button-variants'

export const Route = createFileRoute('/nip')({ loader: () => nipPage(), component: Nip })

function Nip() {
  const user = Route.useLoaderData()
  if (!user)
    return (
      <Panel title="Silakan masuk dulu">
        <p className="text-body-sm text-content-secondary">Sesi Anda sudah berakhir. Buka lagi aplikasinya, lalu tekan Masuk.</p>
        <Link to="/masuk" className={buttonVariants({ variant: 'tertiary', size: 'lg', className: 'w-full' })}>
          Ke halaman masuk
        </Link>
      </Panel>
    )

  const { state } = user
  if (state === 'refused')
    return (
      <Panel title="Akses ditutup">
        <p className="text-body-sm text-content-secondary">
          Data kepegawaian Anda tidak aktif di BPS Provinsi Kalimantan Utara, jadi akun ini tidak bisa dipakai untuk masuk.
          Jika ini keliru, hubungi tim Kepegawaian.
        </p>
        <SwitchAccount email={user.email} />
      </Panel>
    )
  if (state === 'allowed')
    return (
      <Panel title="Akun sudah terhubung">
        <Continue />
      </Panel>
    )
  return (
    <Panel title="Hubungkan dengan data pegawai">
      <NipForm />
      <SwitchAccount email={user.email} />
    </Panel>
  )
}
