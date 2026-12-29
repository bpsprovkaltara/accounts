import { createFileRoute } from '@tanstack/react-router'
import { syncIsFresh } from '@/menara-sync'
import { server } from '@/server'

/** Answers 503 when the Menara copy is older than 30 minutes, for the uptime check. Docker only needs an answer. */
async function GET() {
  const menara = await syncIsFresh(server().db).catch(() => null)
  return Response.json(
    { database: menara !== null, menara: menara ?? false },
    { status: menara ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  )
}

export const Route = createFileRoute('/api/health')({ server: { handlers: { GET, ANY: () => new Response('Not found', { status: 404 }) } } })
