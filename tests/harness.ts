import { randomBytes, randomInt } from 'node:crypto'
import { Auth as AuthJs, type AuthConfig } from '@auth/core'
import { getToken as getTokenV5 } from '@auth/core/jwt'
import { getToken as getTokenV4 } from 'next-auth/jwt'
import { Client } from 'pg'
import { AuthHandler } from '../node_modules/next-auth/core/index.js'
import { saveApp } from '@/apps'
import { createAuth } from '@/auth'
import { createDb } from '@/db'
import { createHandler } from '@/handler'
import { createSendWhatsApp } from '@/whatsapp'
import './fake-google'

/** "built" runs the same tests against the server that is shipped (`bun run build` first). */
export const BUILT = process.env.TEST_SERVER === 'built'
const DB = `accounts_${BUILT ? 'built' : 'memory'}_test`
const dbUrl = (name: string) => `${process.env.TEST_DATABASE_URL ?? `postgresql://${process.env.USER}@localhost:5432`}/${name}`

export const ACCOUNTS = 'http://localhost:4600'
export const APPS = {
  suaraku: 'http://localhost:4601', // Auth.js 5, like Suaraku, Kinara and Menara
  sigura: 'http://localhost:4602', // next-auth 4, like Sigura
  polos: 'http://localhost:4603', // plain OIDC, like New Reminder would use
} as const
export type App = keyof typeof APPS
export const SECRETS = {} as Record<App, string>
export const redirectUri = (app: App) => (app === 'polos' ? `${APPS.polos}/cb` : `${APPS[app]}/api/auth/callback/accounts`)
const appSecret = randomBytes(32).toString('hex')

/** What New Reminder was asked to send, newest last. Set `down` to make it refuse, `delay` to make it slow. */
export const whatsApp = { sent: [] as { phone: string; message: string; key: string; sensitive: boolean }[], down: false, delay: 0 }
export const codes = (nomorHp: string) =>
  whatsApp.sent.filter((m) => m.phone === nomorHp).flatMap((m) => /\*(\d{6})\*/.exec(m.message)?.[1] ?? [])
/** Sending happens after the answer, so wait for it. */
export async function eventually<T>(check: () => T | Promise<T>): Promise<NonNullable<T>> {
  for (let i = 0; i < 100; i++) {
    const value = await check()
    if (value) return value
    await Bun.sleep(20)
  }
  throw new Error('did not happen within 2 seconds')
}
export const codeFor = (nomorHp: string) => eventually(() => codes(nomorHp).at(-1))

/** What Menara answers. */
export const menara = { people: [] as object[], total: undefined as number | undefined, status: 200, requests: 0, endless: false }

function fakeNewReminder(request: Request) {
  if (request.method !== 'POST') return new Response(null, { status: 500 }) // it has no pages, so an app with a login page that fails
  return request.json().then(async (body: { recipient: { phone: string }; message: string; idempotencyKey: string; sensitive: boolean }) => {
    await Bun.sleep(whatsApp.delay)
    if (whatsApp.down) return Response.json({ error: 'enqueue_failed' }, { status: 503 })
    whatsApp.sent.push({ phone: body.recipient.phone, message: body.message, key: body.idempotencyKey, sensitive: body.sensitive })
    return Response.json({ notification: { id: 'x' } })
  })
}
/** Two people per page, so paging is always tested. */
function fakeMenara(request: Request) {
  menara.requests++
  if (request.headers.get('authorization') !== 'Bearer menara-key') return new Response(null, { status: 401 })
  if (menara.status !== 200) return new Response(null, { status: menara.status })
  const after = new URL(request.url).searchParams.get('afterId')
  const from = after && !menara.endless ? menara.people.findIndex((p) => (p as { id: string }).id === after) + 1 : 0
  const data = menara.people.slice(from, from + 2)
  return Response.json({
    success: true, data, snapshotCursor: '1', cursor: '1', page: 1, limit: 2,
    nextAfterId: (data.at(-1) as { id: string } | undefined)?.id ?? null,
    total: menara.total ?? menara.people.length,
    hasMore: menara.endless || from + 2 < menara.people.length,
  })
}

export const outside = {
  MENARA_BASE_URL: 'http://localhost:4604',
  MENARA_API_KEY: 'menara-key',
  NEW_REMINDER_BASE_URL: 'http://localhost:4605',
  NEW_REMINDER_API_KEY: 'reminder-key',
}

export async function startAll() {
  if (!/^[a-z0-9_]+_test$/.test(DB)) throw new Error(`${DB} is not a test database`) // it is dropped below
  const admin = new Client({ connectionString: dbUrl('postgres') })
  await admin.connect()
  await admin.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`)
  await admin.query(`CREATE DATABASE ${DB}`)
  await admin.end()
  const DATABASE_URL = dbUrl(DB)
  const migrated = Bun.spawnSync(['bunx', 'prisma', 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL } })
  if (migrated.exitCode) throw new Error(`migration failed: ${migrated.stderr}`)

  const db = createDb(DATABASE_URL)
  const secret = randomBytes(32).toString('hex')
  const google = { clientId: 'google-client', clientSecret: 'google-secret' }
  const auth = createAuth({ db, baseURL: ACCOUNTS, secret, google })
  for (const app of Object.keys(APPS) as App[])
    SECRETS[app] = await saveApp(db, { clientId: app, name: app, redirectUris: [redirectUri(app)], logoutUris: [`${APPS[app]}/login`] })

  const servers = [
    Bun.serve({ port: 4601, fetch: suaraku }),
    Bun.serve({ port: 4602, fetch: sigura }),
    Bun.serve({ port: 4603, fetch: () => new Response('polos') }),
    Bun.serve({ port: 4604, fetch: fakeMenara }),
    Bun.serve({ port: 4605, fetch: fakeNewReminder }),
  ]
  let built: Bun.Subprocess | undefined
  if (BUILT) {
    menara.status = 503 // the server syncs when it starts; these tests fill the database themselves
    built = Bun.spawn(['bun', '--preload', `${import.meta.dir}/fake-google.ts`, 'dist/server.js'], {
      env: {
        PATH: process.env.PATH, NODE_ENV: 'production', PORT: '4600', HOSTNAME: 'localhost',
        DATABASE_URL, PUBLIC_URL: ACCOUNTS, AUTH_SECRET: secret,
        GOOGLE_CLIENT_ID: google.clientId, GOOGLE_CLIENT_SECRET: google.clientSecret, ...outside,
      },
      stdout: 'inherit', stderr: 'inherit',
    })
    await eventually(() => fetch(`${ACCOUNTS}/api/health`).then((r) => r.status === 503, () => false))
    await eventually(() => menara.requests)
    menara.status = 200
  } else {
    const handler = createHandler({ auth, db, secret, origin: ACCOUNTS, sendWhatsApp: createSendWhatsApp(outside) })
    // The pages need the built server; here only their addresses matter.
    const page = (request: Request) => {
      const { pathname } = new URL(request.url)
      return pathname.startsWith('/api/') ? handler(request) : new Response(pathname)
    }
    servers.push(Bun.serve({ port: 4600, fetch: page }))
  }
  /** What a deploy does to the built server. */
  const terminate = async () => {
    built?.kill()
    return built?.exited
  }
  return {
    auth,
    db,
    sendWhatsApp: createSendWhatsApp(outside),
    terminate,
    /** Makes a login the way Google does, for tests that do not need the whole flow. */
    person: async (name: string, menaraId?: string) => {
      const user = await db.user.create({ data: { id: name, name, email: `${name}@example.com` } })
      await db.session.create({
        data: { id: name, token: name, userId: user.id, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      })
      if (menaraId) await db.pegawaiLink.create({ data: { userId: user.id, menaraId } })
      return user.id
    },
    stop: async () => {
      await terminate()
      await Promise.all(servers.map((s) => s.stop(true)))
      await db.$disconnect()
    },
  }
}

// ---- The two Auth.js apps, set up the way the real apps would be ----

const claims = {
  // The two library versions have different types for the same callbacks.
  /* eslint-disable @typescript-eslint/no-explicit-any */
  jwt: ({ token, profile, account }: any) =>
    profile ? { ...token, menaraId: profile.menara_id, idToken: account.id_token } : token,
  session: ({ session, token }: any) => ({ ...session, menaraId: token.menaraId }),
}
const logout = (app: App, cookieName: string, idToken: unknown, request: Request) => {
  const url = new URL(`${ACCOUNTS}/api/auth/oauth2/end-session`)
  url.searchParams.set('id_token_hint', String(idToken))
  url.searchParams.set('post_logout_redirect_uri', `${APPS[app]}/login?logged_out=1`)
  const response = new Response(null, { status: 302, headers: { location: url.href } })
  for (const name of new Bun.CookieMap(request.headers.get('cookie') ?? '').keys())
    if (name.startsWith(cookieName)) response.headers.append('set-cookie', `${name}=; Max-Age=0; Path=/`)
  return response
}

const v5 = (): AuthConfig => ({
  secret: appSecret,
  trustHost: true,
  basePath: '/api/auth',
  providers: [
    {
      id: 'accounts',
      name: 'Accounts',
      type: 'oidc',
      issuer: `${ACCOUNTS}/api/auth`,
      clientId: 'suaraku',
      clientSecret: SECRETS.suaraku,
      checks: ['pkce', 'state', 'nonce'],
    },
  ],
  callbacks: claims,
})
async function suaraku(request: Request) {
  const { pathname } = new URL(request.url)
  if (pathname.startsWith('/api/auth/')) return AuthJs(request, v5())
  if (pathname !== '/keluar') return new Response('suaraku')
  const token = await getTokenV5({ req: request, secret: appSecret })
  return logout('suaraku', 'authjs.session-token', token?.idToken, request)
}

process.env.NEXTAUTH_URL = APPS.sigura
async function sigura(request: Request) {
  const { pathname } = new URL(request.url)
  if (pathname === '/keluar') {
    const cookies = Object.fromEntries(new Bun.CookieMap(request.headers.get('cookie') ?? ''))
    const token = await getTokenV4({ req: { cookies, headers: {} } as any, secret: appSecret })
    return logout('sigura', 'next-auth.session-token', token?.idToken, request)
  }
  if (!pathname.startsWith('/api/auth/')) return new Response('sigura')
  const out = await AuthHandler({
    req: request,
    options: {
      secret: appSecret,
      providers: [
        {
          id: 'accounts',
          name: 'Accounts',
          type: 'oauth',
          wellKnown: `${ACCOUNTS}/api/auth/.well-known/openid-configuration`,
          clientId: 'sigura',
          clientSecret: SECRETS.sigura,
          idToken: true,
          checks: ['pkce', 'state', 'nonce'],
          authorization: { params: { scope: 'openid profile email' } },
          profile: (p: any) => ({ id: p.sub, name: p.name, email: p.email }),
        },
      ],
      callbacks: claims,
    },
  })
  const headers = new Headers(out.headers?.map((h: any) => [h.key, h.value] as [string, string]))
  for (const c of out.cookies ?? [])
    headers.append('set-cookie', new Bun.Cookie(c.name, c.value, { ...(c.options as object) }).serialize())
  if (out.redirect) headers.set('location', out.redirect)
  const body = typeof out.body === 'object' ? JSON.stringify(out.body) : (out.body as string)
  return new Response(body, { status: out.redirect ? 302 : (out.status ?? 200), headers })
}

// ---- A person with a browser ----

export type Page = { url: URL; status: number; body: string; response: Response }

export class Browser {
  jars = new Map<string, Map<string, string>>()
  visited: string[] = []
  /** Every person sits at another address, so the limits per address do not mix up the tests. */
  ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`
  /** Google's permanent ID, or "id|email" to give the account another person's email. */
  constructor(public googleAccount: string) {}

  /** One request with this browser's cookies, no redirects followed. */
  async raw(url: string, init: RequestInit = {}): Promise<Response> {
    const { origin } = new URL(url)
    const jar = this.jars.get(origin) ?? this.jars.set(origin, new Map()).get(origin)!
    const headers = new Headers(init.headers)
    headers.set('cf-connecting-ip', this.ip)
    if (jar.size) headers.set('cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '))
    const response = await fetch(url, { ...init, headers, redirect: 'manual' })
    for (const line of response.headers.getSetCookie()) {
      const cookie = Bun.Cookie.parse(line)
      // What a real browser does with this prefix.
      if (cookie.name.startsWith('__Host-') && !(cookie.secure && cookie.path === '/' && !cookie.domain)) continue
      const gone = cookie.maxAge === 0 || (cookie.expires && +new Date(cookie.expires) < Date.now())
      if (gone || !cookie.value) jar.delete(cookie.name)
      // Raw text, because the server compares the encoded signature.
      else jar.set(cookie.name, line.slice(line.indexOf('=') + 1).split(';')[0]!)
    }
    return response
  }

  /** JSON call to the login server from one of its own pages. */
  post(path: string, body: unknown, headers: Record<string, string> = {}) {
    return this.raw(`${ACCOUNTS}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ACCOUNTS, ...headers },
      body: JSON.stringify(body),
    })
  }

  /** Opens an address and does what a person does: picks the Google account, stops at the NIP page. */
  async open(url: string): Promise<Page> {
    for (let hop = 0; hop < 20; hop++) {
      this.visited.push(url)
      const at = new URL(url)
      if (at.origin === 'https://accounts.google.com') {
        const back = new URL(at.searchParams.get('redirect_uri')!)
        back.searchParams.set('code', this.googleAccount)
        back.searchParams.set('state', at.searchParams.get('state')!)
        url = back.href
        continue
      }
      if (at.origin === ACCOUNTS && at.pathname === '/masuk') {
        const r = await this.post('/api/auth/sign-in/social', {
          provider: 'google',
          callbackURL: '/',
          oauth_query: at.search.slice(1),
        })
        const { url: next } = (await r.json()) as { url?: string }
        if (!next) throw new Error(`Google sign-in refused: ${r.status}`)
        url = next
        continue
      }
      const response = await this.raw(url, { headers: { accept: 'text/html', 'sec-fetch-mode': 'navigate' } })
      const location = response.headers.get('location')
      if (!location) return { url: at, status: response.status, body: await response.text(), response }
      url = new URL(location, url).href
    }
    throw new Error('too many redirects')
  }

  /** Presses "Masuk" in an app. */
  async signIn(app: 'suaraku' | 'sigura'): Promise<Page> {
    const base = `${APPS[app]}/api/auth`
    const { csrfToken } = (await (await this.raw(`${base}/csrf`)).json()) as { csrfToken: string }
    const form = { csrfToken, callbackUrl: `${APPS[app]}/` }
    const r = await this.raw(`${base}/signin/accounts`, {
      method: 'POST',
      ...(app === 'suaraku'
        ? { body: new URLSearchParams(form), headers: { origin: APPS[app] } }
        : { body: JSON.stringify(form), headers: { origin: APPS[app], 'content-type': 'application/json' } }),
    })
    return this.open(r.headers.get('location')!)
  }

  async session(app: 'suaraku' | 'sigura') {
    const r = await this.raw(`${APPS[app]}/api/auth/session`)
    return (await r.json()) as { menaraId?: string } | null
  }

  /** On the NIP page: type the NIP, then the code from WhatsApp, then go on to the app. */
  async link(page: Page, nip: string, nomorHp: string): Promise<Page> {
    await this.post('/api/nip/kirim', { nip })
    const r = await this.post('/api/nip/kode', { kode: await codeFor(nomorHp) })
    if (r.status !== 200) throw new Error(`linking failed: ${r.status}`)
    const next = await this.post('/api/auth/oauth2/continue', {
      postLogin: true,
      oauth_query: page.url.search.slice(1),
    })
    const { url } = (await next.json()) as { url: string }
    return this.open(new URL(url, ACCOUNTS).href)
  }
}
