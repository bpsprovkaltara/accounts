import { Link, createFileRoute } from '@tanstack/react-router'
import { Panel } from '@/components/panel'
import { SwitchAccount } from '@/components/switch-account'
import { homePage } from '@/functions'
import { buttonVariants } from '@/ui/button-variants'

export const Route = createFileRoute('/')({ loader: () => homePage(), component: Home })

function Home() {
  const { nama, email, admin } = Route.useLoaderData()
  return (
    <Panel title={nama}>
      <p className="text-body-sm text-content-secondary">
        Akun Anda siap dipakai. Buka aplikasi yang Anda perlukan, lalu tekan Masuk.
      </p>
      {admin && (
        <Link to="/admin" className={buttonVariants({ variant: 'tertiary', size: 'lg', className: 'w-full' })}>
          Halaman admin
        </Link>
      )}
      <SwitchAccount email={email} />
    </Panel>
  )
}
