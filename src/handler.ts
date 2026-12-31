import type { Auth } from './auth'
import { finishLink, type LinkDeps, requestCode } from './pegawai'
import { withOwnStateCookie } from './state-cookie'

/**
 * Everything else Better Auth offers (password, linking, client registration...) answers 404.
 * Userinfo stays closed too: apps read the ID token, and an access token keeps working there after
 * its session is deleted outside a web request, for example by the Menara sync.
 */
export const OPEN_PATHS = new Set([
  '/sign-in/social',
  '/callback/google',
  '/sign-out',
  '/jwks',
  '/.well-known/openid-configuration',
  '/oauth2/authorize',
  '/oauth2/continue',
  '/oauth2/token',
  '/oauth2/end-session',
  '/oauth2/end-session/confirm',
])

type Deps = LinkDeps & { auth: Auth; origin: string }

/** Answers every address under /api/auth and /api/nip. */
export function createHandler({ auth, origin, ...deps }: Deps) {
  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/auth/') && OPEN_PATHS.has(pathname.slice('/api/auth'.length)))
      return withOwnStateCookie(request, auth.handler)

    if (request.method !== 'POST' || (pathname !== '/api/nip/kirim' && pathname !== '/api/nip/kode'))
      return new Response('Not found', { status: 404 })
    if (request.headers.get('origin') !== origin) return new Response('Forbidden', { status: 403 })
    const login = await auth.api.getSession({ headers: request.headers })
    if (!login) return new Response('Unauthorized', { status: 401 })
    const user = { id: login.user.id, email: login.user.email, ip: login.session.ipAddress }
    const body = (await request.json().catch(() => null)) as { nip?: unknown; kode?: unknown } | null

    if (pathname === '/api/nip/kirim') {
      const nip = String(body?.nip ?? '').replace(/\s/g, '')
      if (!/^\d{18}$/.test(nip)) return Response.json({ error: 'nip' }, { status: 400 })
      const result = await requestCode(deps, user, nip)
      return Response.json({ result }, { status: { ok: 200, linked: 409, limit: 429 }[result] })
    }
    const ok = await finishLink(deps, user, String(body?.kode ?? '').trim())
    return Response.json({ ok }, { status: ok ? 200 : 400 })
  }
}
