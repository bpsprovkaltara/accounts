import { createFileRoute } from '@tanstack/react-router'
import { logFailure } from '@/log'
import { server } from '@/server'

const handle = ({ request }: { request: Request }) =>
  server().handler(request).catch((error) => {
    logFailure('api', error) // Start would log all of it
    return new Response('Internal error', { status: 500 })
  })

export const Route = createFileRoute('/api/$')({
  server: { handlers: { GET: handle, POST: handle, ANY: () => new Response('Not found', { status: 404 }) } },
})
