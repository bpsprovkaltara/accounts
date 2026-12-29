import Link from 'next/link'
import { linkState } from '@/pegawai'
import { server } from '@/server'
import { currentUser } from '@/session'
import { buttonVariants } from '@/ui/button-variants'
import { Panel } from '../panel'
import { SwitchAccount } from '../switch-account'
import { Continue, NipForm } from './nip-form'

export default async function Nip() {
  const user = await currentUser()
  if (!user)
    return (
      <Panel title="Silakan masuk dulu">
        <p className="text-body-sm text-content-secondary">Sesi Anda sudah berakhir. Buka lagi aplikasinya, lalu tekan Masuk.</p>
        <Link href="/masuk" className={buttonVariants({ variant: 'tertiary', size: 'lg', className: 'w-full' })}>
          Ke halaman masuk
        </Link>
      </Panel>
    )

  const { state } = await linkState(server().db, user.id)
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
