import { createFileRoute } from '@tanstack/react-router'
import { server } from '@/server'

const handle = ({ request }: { request: Request }) => server().handler(request)

export const Route = createFileRoute('/api/$')({
  server: { handlers: { GET: handle, POST: handle, ANY: () => new Response('Not found', { status: 404 }) } },
})
