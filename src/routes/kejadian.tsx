import { createFileRoute } from '@tanstack/react-router'
import { Events } from '@/components/event-list'
import { MyPage } from '@/components/inside'
import { eventsPage } from '@/functions'

export const Route = createFileRoute('/kejadian')({ loader: () => eventsPage(), component: Kejadian })

function Kejadian() {
  const { me, ...first } = Route.useLoaderData()
  return (
    <MyPage me={me} title="Kejadian" note="Yang terbaru di atas, waktu WITA.">
      <Events first={first} />
    </MyPage>
  )
}
