import { createFileRoute } from '@tanstack/react-router'
import { logoResponse } from '@/apps'
import { logFailure } from '@/log'
import { server } from '@/server'

const GET = ({ params }: { params: { id: string } }) =>
  logoResponse(server().db, params.id).catch((error) => {
    logFailure('logo', error)
    return new Response('Internal error', { status: 500 })
  })

export const Route = createFileRoute('/api/logo/$id')({ server: { handlers: { GET, ANY: () => new Response('Not found', { status: 404 }) } } })
