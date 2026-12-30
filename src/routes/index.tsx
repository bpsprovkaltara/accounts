import { createFileRoute } from '@tanstack/react-router'
import { AppList } from '@/components/app-list'
import { MyPage } from '@/components/inside'
import { Landing } from '@/components/landing'
import { homePage } from '@/functions'

export const Route = createFileRoute('/')({ loader: () => homePage(), component: Home })

function Home() {
  const mine = Route.useLoaderData()
  if (!mine) return <Landing />
  return (
    <MyPage me={mine.me} title="Mau buka yang mana?" note="Akun Anda siap dipakai. Pilih aplikasi untuk langsung masuk.">
      <AppList apps={mine.apps} />
    </MyPage>
  )
}
