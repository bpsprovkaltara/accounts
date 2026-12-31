import { createFileRoute } from '@tanstack/react-router'
import { MyPage } from '@/components/inside'
import { Logins } from '@/components/logins'
import { loginsPage } from '@/functions'

export const Route = createFileRoute('/riwayat')({ loader: () => loginsPage(), component: Riwayat })

function Riwayat() {
  const { me, logins } = Route.useLoaderData()
  return (
    <MyPage me={me} title="Riwayat masuk" note="Login ke Accounts dalam 90 hari terakhir, waktu WITA.">
      <Logins logins={logins} />
    </MyPage>
  )
}
