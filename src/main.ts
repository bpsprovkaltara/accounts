import { readdirSync } from 'node:fs'
import start, { messagesSent } from '../dist/server/start-entry.js'
import { logFailure } from './log'

const HEADERS = {
  // shortcut: no script-src, Start's inline scripts would need a nonce. Add one when pages show outside content.
  'content-security-policy': "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  // Addresses here carry login data. Not "no-referrer": that also empties the Origin header the server checks.
  'referrer-policy': 'same-origin',
}
const CLIENT = `${import.meta.dir}/client`
// Listed once at the start, so a request can only reach these files.
const files = new Set(readdirSync(`${CLIENT}/assets`).map((name) => `/assets/${name}`))

async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (files.has(pathname) && ['GET', 'HEAD'].includes(request.method))
    return new Response(Bun.file(CLIENT + pathname), { headers: { 'cache-control': 'public, max-age=31536000, immutable' } })
  // Start stops halfway when the visitor disconnects; a change that began must finish.
  Object.defineProperty(request, 'signal', { value: new AbortController().signal })
  const response = await start.fetch(request)
  if (!pathname.startsWith('/api/')) response.headers.set('cache-control', 'private, no-store')
  return response
}

// `http.stop()` forgets a request whose visitor has gone, but its work goes on.
const running = new Set<Promise<Response>>()

const http = Bun.serve({
  port: process.env.PORT ?? 3010,
  hostname: process.env.HOSTNAME,
  // Bun cuts a request after 10 seconds without data, also while Google or the database is still working. This is its maximum.
  idleTimeout: 255,
  async fetch(request) {
    const work = answer(request)
    running.add(work)
    const response = await work.finally(() => running.delete(work))
    for (const [name, value] of Object.entries(HEADERS)) response.headers.set(name, value)
    return response
  },
  // For example a request with a broken Host.
  error(error) {
    logFailure('server', error)
    return new Response('Internal error', { status: 500, headers: HEADERS })
  },
})
console.log(`Accounts listens on ${http.url}`)

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, async () => {
    const finished = http
      .stop()
      .then(() => Promise.allSettled(running))
      .then(messagesSent)
      .then(() => true)
    // Docker ends the process itself after 10 seconds.
    if (!(await Promise.race([finished, Bun.sleep(8_000)]))) console.error('[stop] gave up waiting, a WhatsApp message may be lost')
    process.exit(0)
  })
