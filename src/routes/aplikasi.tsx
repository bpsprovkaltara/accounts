import { createFileRoute } from '@tanstack/react-router'
import { Apps } from '@/components/apps'
import { MyPage } from '@/components/inside'
import { appsPage } from '@/functions'

export const Route = createFileRoute('/aplikasi')({ loader: () => appsPage(), component: Aplikasi })

function Aplikasi() {
  const { me, apps, publicUrl } = Route.useLoaderData()
  return (
    <MyPage me={me} title="Aplikasi" note="Aplikasi yang boleh memakai login Accounts.">
      <Apps apps={apps} publicUrl={publicUrl} />
    </MyPage>
  )
}
