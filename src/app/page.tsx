import Link from 'next/link'
import { redirect } from 'next/navigation'
import { adminId } from '@/admin'
import { linkState } from '@/pegawai'
import { server } from '@/server'
import { currentUser } from '@/session'
import { buttonVariants } from '@/ui/button-variants'
import { Panel } from './panel'
import { SwitchAccount } from './switch-account'

export default async function Home() {
  const user = await currentUser()
  if (!user) redirect('/masuk')
  const { db } = server()
  const { state, menaraId } = await linkState(db, user.id)
  if (state !== 'allowed') redirect('/nip')
  const pegawai = await db.pegawai.findUniqueOrThrow({ where: { menaraId } })
  return (
    <Panel title={pegawai.namaLengkap}>
      <p className="text-body-sm text-content-secondary">
        Akun Anda siap dipakai. Buka aplikasi yang Anda perlukan, lalu tekan Masuk.
      </p>
      {(await adminId(db, user.id)) && (
        <Link href="/admin" className={buttonVariants({ variant: 'tertiary', size: 'lg', className: 'w-full' })}>
          Halaman admin
        </Link>
      )}
      <SwitchAccount email={user.email} />
    </Panel>
  )
}
