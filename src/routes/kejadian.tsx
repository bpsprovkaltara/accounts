import { createFileRoute } from '@tanstack/react-router'
import { EventList } from '@/components/event-list'
import { MyPage } from '@/components/inside'
import { eventsPage } from '@/functions'

export const Route = createFileRoute('/kejadian')({ loader: () => eventsPage(), component: Kejadian })

function Kejadian() {
  const { me, log } = Route.useLoaderData()
  return (
    <MyPage me={me} title="Kejadian" note="50 kejadian terakhir, waktu WITA.">
      <EventList log={log} />
    </MyPage>
  )
}
