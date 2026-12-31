import { afterAll, beforeAll, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import * as oidc from 'openid-client'
import { OPEN_PATHS } from '@/handler'
import { ACCOUNTS, APPS, BUILT, Browser, SECRETS, codeFor, codes, eventually, redirectUri, startAll, whatsApp } from './harness'

let sys: Awaited<ReturnType<typeof startAll>>
let polos: oidc.Configuration
const API = `${ACCOUNTS}/api/auth`

beforeAll(async () => {
  sys = await startAll()
  polos = await oidc.discovery(
    new URL(API), 'polos', undefined, oidc.ClientSecretBasic(SECRETS.polos),
    { execute: [oidc.allowInsecureRequests] },
  )
})
afterAll(() => sys.stop())
beforeEach(async () => {
  whatsApp.sent = []
  whatsApp.down = false
  await sys.db.user.deleteMany()
  await sys.db.verification.deleteMany()
  await sys.db.auditLog.deleteMany()
  await sys.db.admin.deleteMany()
  await sys.db.pegawai.deleteMany()
  const person = (menaraId: string, nip: string, nomorHp: string | null, status = 'AKTIF') => ({
    menaraId, nip, nomorHp, status, namaLengkap: `Pegawai ${menaraId}`,
  })
  await sys.db.pegawai.createMany({
    data: [
      person('m-ani', '199001012015012001', '6281100000001'),
      person('m-budi', '198501012010011002', '6281100000002'),
      person('m-citra', '199201012018012003', null),
      person('m-dedi', '196501011990011004', '6281100000004', 'PENSIUN'),
    ],
  })
})

const NIP = { ani: '199001012015012001', budi: '198501012010011002' }
const HP = { ani: '6281100000001', budi: '6281100000002' }

/** Starts a login in the plain app and returns what is needed to finish it. */
async function plainLogin(extra: Record<string, string> = {}) {
  const verifier = oidc.randomPKCECodeVerifier()
  const state = oidc.randomState()
  const nonce = oidc.randomNonce()
  const url = oidc.buildAuthorizationUrl(polos, {
    redirect_uri: redirectUri('polos'),
    scope: 'openid profile email',
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256',
    state,
    nonce,
    ...extra,
  })
  const finish = (at: URL) =>
    oidc.authorizationCodeGrant(polos, at, {
      pkceCodeVerifier: verifier, expectedState: state, expectedNonce: nonce,
    })
  return { url: url.href, finish }
}
async function linked(name: 'ani' | 'budi') {
  const b = new Browser(`google-${name}`)
  const page = await b.open((await plainLogin()).url)
  expect(page.url.pathname).toBe('/nip')
  const done = await b.link(page, NIP[name], HP[name])
  expect(done.url.searchParams.get('code')).toBeTruthy()
  return b
}
async function unlinked() {
  const b = new Browser('google-orang-luar')
  const page = await b.open((await plainLogin()).url)
  expect(page.url.pathname).toBe('/nip')
  return { b, page }
}
const count = (table: 'account' | 'session' | 'oauthAccessToken' | 'pegawaiLink'): Promise<number> =>
  (sys.db[table] as { count(): Promise<number> }).count()
/** The code was refused behind the scenes, and the admin can see why. */
const notSent = (detail: string) => eventually(() => sys.db.auditLog.count({ where: { action: 'code_not_sent', detail } }))
/** No code, no token, nothing handed out. */
const nothingIssued = async () => {
  expect(await count('oauthAccessToken')).toBe(0)
  expect(await sys.db.verification.count({ where: { value: { contains: '"authorization_code"' } } })).toBe(0)
}

describe('1. nobody gets in without a pegawai', () => {
  test('control: the same requests do work for a linked pegawai', async () => {
    const b = await linked('ani')
    for (const extra of [{}, { prompt: 'none' }] as Record<string, string>[]) {
      const { url, finish } = await plainLogin(extra)
      const tokens = await finish((await b.open(url)).url)
      expect(tokens.claims()?.menara_id).toBe('m-ani')
    }
  })

  test('unlinked: every way to ask for a login stops', async () => {
    const { b } = await unlinked()
    const cases: [Record<string, string>, (u: URL) => void][] = [
      [{}, (u) => expect(u.pathname).toBe('/nip')],
      [{ prompt: 'consent' }, (u) => expect(u.pathname).toBe('/nip')],
      [{ max_age: '9999' }, (u) => expect(u.pathname).toBe('/nip')],
      [{ prompt: 'none' }, (u) => expect(u.searchParams.get('error')).toBe('interaction_required')],
      [{ scope: 'profile email' }, (u) => expect(u.searchParams.get('error')).toBe('invalid_scope')],
      [{ scope: 'openid offline_access' }, (u) => expect(u.searchParams.get('error')).toBe('invalid_scope')],
      [{ resource: 'https://api.example.com' }, (u) => expect(u.searchParams.get('error')).toBe('invalid_target')],
    ]
    for (const [extra, check] of cases) check((await b.open((await plainLogin(extra)).url)).url)
    await nothingIssued()
  })

  test('unlinked: pressing "continue" without a NIP goes back to the NIP page', async () => {
    const { b, page } = await unlinked()
    const oauth_query = page.url.search.slice(1)
    for (const flag of ['postLogin', 'selected', 'created']) {
      const r = await b.post('/api/auth/oauth2/continue', { [flag]: true, oauth_query })
      const { url } = (await r.json()) as { url: string }
      expect(new URL(url, ACCOUNTS).pathname).toBe('/nip')
    }
    const forged = `${oauth_query}&ba_pl=anything`
    expect((await b.post('/api/auth/oauth2/continue', { postLogin: true, oauth_query: forged })).status).toBe(400)
    await nothingIssued()
  })

  test('second barrier: a code that exists anyway gives no token once the link is gone', async () => {
    const b = await linked('ani')
    const { url, finish } = await plainLogin()
    const at = (await b.open(url)).url
    expect(at.searchParams.get('code')).toBeTruthy()
    await sys.db.pegawaiLink.deleteMany()
    await expect(finish(at)).rejects.toMatchObject({ error: 'access_denied' })
    expect(await count('oauthAccessToken')).toBe(0)
  })

  test('every Better Auth address that is not on the list answers 404', async () => {
    const { b } = await unlinked()
    const closed = Object.values(sys.auth.api)
      .map((e) => (e as { path?: string }).path)
      .filter((p): p is string => !!p && !OPEN_PATHS.has(p) && p !== '/callback/:id')
    expect(closed).toEqual(expect.arrayContaining([
      '/link-social', '/change-password', '/sign-up/email', '/update-user', '/unlink-account',
      '/token', '/get-session', '/oauth2/consent', '/oauth2/register', '/oauth2/create-client', '/oauth2/userinfo',
    ]))
    for (const path of closed)
      for (const method of ['GET', 'POST'])
        for (const p of [path.replaceAll(/:\w+/g, 'x'), `${path}/`]) {
          const r = await b.raw(`${API}${p}`, {
            method,
            headers: { origin: ACCOUNTS, 'content-type': 'application/json' },
            ...(method === 'POST' && { body: '{}' }),
          })
          expect([p, method, r.status]).toEqual([p, method, 404])
        }
  })

  test('tricks with the address do not open a closed path', async () => {
    const b = await linked('ani')
    for (const p of ['//link-social', '/%6cink-social', '/jwks/../link-social', '/jwks/%2e%2e/link-social', '/link-social?x=/jwks', '/LINK-SOCIAL', '/jwks%2f..%2flink-social', '/callback/other']) {
      const r = await b.raw(`${API}${p}`, {
        method: 'POST',
        headers: { origin: ACCOUNTS, 'content-type': 'application/json' },
        body: JSON.stringify({ provider: 'google', callbackURL: '/' }),
      })
      expect([p, r.status]).toEqual([p, 404])
    }
  })

  test('another website cannot use my login', async () => {
    const { b, page } = await unlinked()
    const evil = { origin: 'https://evil.example' }
    expect((await b.post('/api/nip/kirim', { nip: NIP.ani }, evil)).status).toBe(403)
    expect(await sys.db.linkCode.count()).toBe(0)
    const r = await b.post('/api/auth/oauth2/continue', { postLogin: true, oauth_query: page.url.search.slice(1) }, evil)
    expect(r.status).toBe(403)
  })

  test('Google sign-in with a ready-made ID token is refused', async () => {
    const b = new Browser('x')
    const r = await b.post('/api/auth/sign-in/social', { provider: 'google', idToken: { token: 'a.b.c' } })
    expect(r.ok).toBe(false)
    expect(await count('session')).toBe(0)
  })

  test('a link cannot be changed or taken over', async () => {
    const ani = await linked('ani')
    whatsApp.sent = []
    expect((await ani.post('/api/nip/kirim', { nip: NIP.budi })).status).toBe(409) // linked person asks for someone else
    const { b: other } = await unlinked()
    expect((await other.post('/api/nip/kirim', { nip: NIP.ani })).status).toBe(200) // someone else asks for a taken NIP
    await notSent('already_linked')
    expect(whatsApp.sent).toEqual([])
    expect(await sys.db.pegawaiLink.findMany({ select: { menaraId: true } })).toEqual([{ menaraId: 'm-ani' }])
  })

  test('another Google account with the same email does not become the same person', async () => {
    await linked('ani')
    const thief = new Browser('google-lain|google-ani@example.com')
    const page = await thief.open((await plainLogin()).url)
    expect(page.url.pathname).toBe('/gagal')
    expect(page.url.searchParams.get('error')).toBe('account_not_linked')
    expect(await count('account')).toBe(1)
    expect(await count('session')).toBe(1) // only Ani's own
    const again = await thief.open((await plainLogin({ prompt: 'none' })).url)
    expect(again.url.searchParams.get('error')).toBe('login_required')
  })

  test('two accounts with a valid code for the same pegawai: only the first is linked', async () => {
    const people = ['a', 'b'].map((n) => new Browser(`google-${n}`))
    const sent: string[] = []
    for (const [i, p] of people.entries()) {
      await p.open((await plainLogin()).url)
      await p.post('/api/nip/kirim', { nip: NIP.ani })
      sent.push(await eventually(() => codes(HP.ani)[i]))
    }
    const results = await Promise.all(people.map((p, i) => p.post('/api/nip/kode', { kode: sent[i] })))
    expect(results.map((r) => r.status).sort()).toEqual([200, 400])
    expect(await count('pegawaiLink')).toBe(1)
  })

  test('codes: wrong 5 times, used by another account, expired, replaced by a newer one', async () => {
    const { b } = await unlinked()
    const ask = async (nth: number) => {
      await b.post('/api/nip/kirim', { nip: NIP.ani })
      return eventually(() => codes(HP.ani)[nth])
    }
    const status = async (who: Browser, kode: string) => (await who.post('/api/nip/kode', { kode })).status

    const first = await ask(0)
    const stranger = new Browser('google-lain')
    await stranger.open((await plainLogin()).url)
    expect(await status(stranger, first)).toBe(400)
    const wrong = first === '000000' ? '111111' : '000000'
    expect(await Promise.all(Array.from({ length: 5 }, () => status(b, wrong)))).toEqual([400, 400, 400, 400, 400])
    expect(await status(b, first)).toBe(400)
    expect(await sys.db.auditLog.count({ where: { action: 'code_guessed', menaraId: 'm-ani' } })).toBe(1)

    const second = await ask(1)
    const third = await ask(2)
    if (second !== third) expect(await status(b, second)).toBe(400)
    await sys.db.linkCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
    expect(await status(b, third)).toBe(400)
    expect(await count('pegawaiLink')).toBe(0)
  })

  test('the same answer for every NIP, and a code only for one that may link', async () => {
    const people = { ani: NIP.ani, tanpaNomor: '199201012018012003', pensiun: '196501011990011004', tidakAda: '111111111111111111' }
    const answers = []
    for (const nip of Object.values(people)) {
      const b = new Browser(`google-${nip}`)
      await b.open((await plainLogin()).url)
      const r = await b.post('/api/nip/kirim', { nip })
      answers.push([r.status, await r.json()])
    }
    expect(answers).toEqual(Array(4).fill([200, { result: 'ok' }]))
    await codeFor(HP.ani)
    await notSent('no_number')
    expect(whatsApp.sent).toHaveLength(1)
    const b = new Browser('google-salah-ketik')
    await b.open((await plainLogin()).url)
    expect((await b.post('/api/nip/kirim', { nip: '123' })).status).toBe(400)
    expect(await sys.db.linkCode.count()).toBe(4)
  })

  test('no code when two pegawai share the NIP or the number', async () => {
    const budi = { menaraId: 'm-budi' }
    await sys.db.pegawai.update({ where: budi, data: { nomorHp: HP.ani } })
    const { b } = await unlinked()
    await b.post('/api/nip/kirim', { nip: NIP.ani })
    await notSent('number_shared')
    await sys.db.pegawai.update({ where: budi, data: { nomorHp: HP.budi, nip: NIP.ani } })
    await b.post('/api/nip/kirim', { nip: NIP.ani })
    await notSent('nip_shared')
    expect(whatsApp.sent).toEqual([])
  })

  test('3 codes an hour per Google account, also when asked at the same time', async () => {
    const { b } = await unlinked()
    const all = await Promise.all(Array.from({ length: 6 }, () => b.post('/api/nip/kirim', { nip: NIP.ani })))
    expect(all.map((r) => r.status).sort()).toEqual([200, 200, 200, 429, 429, 429])
  })

  test('3 codes an hour per pegawai, without telling the person who asks', async () => {
    for (let i = 0; i < 4; i++) {
      const b = new Browser(`google-${i}`)
      await b.open((await plainLogin()).url)
      expect((await b.post('/api/nip/kirim', { nip: NIP.ani })).status).toBe(200)
      if (i < 3) await eventually(() => codes(HP.ani)[i])
    }
    await notSent('limit')
    expect(codes(HP.ani)).toHaveLength(3)
  })

  test('9 requests a day per Google account, and 100 codes an hour in total', async () => {
    const { b } = await unlinked()
    const { id } = await sys.db.user.findFirstOrThrow()
    const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000)
    await sys.db.linkCode.createMany({ data: Array.from({ length: 9 }, () => ({ userId: id, createdAt: ago(23) })) })
    expect((await b.post('/api/nip/kirim', { nip: NIP.ani })).status).toBe(429)
    await sys.db.linkCode.updateMany({ data: { createdAt: ago(25) } })
    await sys.db.linkCode.createMany({ data: Array.from({ length: 100 }, () => ({ userId: id, menaraId: 'm-lain', createdAt: ago(0.5) })) })
    const other = new Browser('google-lain')
    await other.open((await plainLogin()).url)
    expect((await other.post('/api/nip/kirim', { nip: NIP.ani })).status).toBe(200)
    await notSent('total_limit')
    expect(whatsApp.sent).toEqual([])
  })

  test('60 requests an hour per network address', async () => {
    const { b } = await unlinked()
    const { id } = await sys.db.user.findFirstOrThrow()
    const { ipAddress } = await sys.db.session.findFirstOrThrow()
    expect(ipAddress).toBe(b.ip)
    const other = await sys.db.user.create({ data: { id: `${id}x`, name: 'x', email: 'x@example.com' } })
    await sys.db.linkCode.createMany({ data: Array.from({ length: 60 }, () => ({ userId: other.id, ip: b.ip })) })
    expect((await b.post('/api/nip/kirim', { nip: NIP.ani })).status).toBe(429)
  })

  test('the messages and the audit log: nothing secret, and a notice after linking', async () => {
    await linked('ani')
    const kode = codes(HP.ani)[0]!
    const notice = await eventually(() => whatsApp.sent[1])
    expect(notice.message).toContain('sekarang terhubung')
    expect(notice.phone).toBe(HP.ani)
    expect(whatsApp.sent[0]!.message).toContain('go***@example.com')
    // New Reminder keeps no readable copy of these.
    expect(whatsApp.sent.every((m) => m.sensitive === true)).toBe(true)
    await eventually(() => sys.db.auditLog.count({ where: { action: 'code_sent' } }))
    const log = await sys.db.auditLog.findMany({ select: { action: true, menaraId: true, detail: true } })
    expect(log.map((l) => l.action).sort()).toEqual(['code_sent', 'linked'])
    for (const secret of [kode, HP.ani, NIP.ani, 'google-ani@']) expect(JSON.stringify(log)).not.toContain(secret)
    const stored = await sys.db.linkCode.findFirstOrThrow()
    expect(JSON.stringify(stored)).not.toContain(kode)
  })

  test('New Reminder down: recorded for the admin, and the person can ask again', async () => {
    whatsApp.down = true
    const { b } = await unlinked()
    expect((await b.post('/api/nip/kirim', { nip: NIP.ani })).status).toBe(200)
    await notSent('503 enqueue_failed')
    whatsApp.down = false
    await b.post('/api/nip/kirim', { nip: NIP.ani })
    expect((await b.post('/api/nip/kode', { kode: await codeFor(HP.ani) })).status).toBe(200)
  })

  test('an app cannot be used with another redirect address or without PKCE', async () => {
    const b = await linked('ani')
    const { url } = await plainLogin()
    const other = new URL(url)
    other.searchParams.set('redirect_uri', 'https://evil.example/cb')
    const page = await b.open(other.href)
    expect(page.url.origin).toBe(ACCOUNTS)
    expect(page.url.searchParams.get('code')).toBeNull()
    const noPkce = new URL(url)
    noPkce.searchParams.delete('code_challenge')
    noPkce.searchParams.delete('code_challenge_method')
    expect((await b.open(noPkce.href)).url.searchParams.get('error')).toBe('invalid_request')
  })
})

describe('two Google pages at the same time', () => {
  /** Opens a login up to the Google page, without choosing an account yet. */
  async function atGoogle(b: Browser) {
    const { url, finish } = await plainLogin()
    const toLogin = await b.raw(url, { headers: { accept: 'text/html', 'sec-fetch-mode': 'navigate' } })
    const page = new URL(toLogin.headers.get('location')!, url)
    expect(page.pathname).toBe('/masuk')
    const body = { provider: 'google', callbackURL: '/', oauth_query: page.search.slice(1) }
    const google = (await (await b.post('/api/auth/sign-in/social', body)).json()) as { url: string }
    const back = new URL(`${API}/callback/google`)
    back.searchParams.set('code', b.googleAccount)
    back.searchParams.set('state', new URL(google.url).searchParams.get('state')!)
    return { back: back.href, finish }
  }
  const jar = (b: Browser) => b.jars.get(ACCOUNTS)!
  const loggedOut = async () => {
    const b = await linked('ani')
    jar(b).clear()
    await sys.db.session.deleteMany()
    return b
  }

  for (const order of [[0, 1], [1, 0]] as const)
    test(`both reach their own app, also when ${order[0] ? 'the last' : 'the first'} one is finished first`, async () => {
      const b = await loggedOut()
      const logins = [await atGoogle(b), await atGoogle(b)]
      for (const i of order) {
        const tokens = await logins[i]!.finish((await b.open(logins[i]!.back)).url)
        expect(tokens.claims()?.menara_id).toBe('m-ani')
      }
      expect([...jar(b).keys()].filter((name) => name.includes('state'))).toEqual([])
    })

  test('a way back from Google still works once, and only in the browser that started it', async () => {
    const [b, other] = [await loggedOut(), new Browser('google-ani')]
    const [first, second] = [await atGoogle(b), await atGoogle(b)]
    const refused = async (who: Browser, url: string) => {
      const page = await who.open(url)
      expect(page.url.pathname).toBe('/gagal')
      expect(page.url.searchParams.get('error')).toBe('state_mismatch')
    }
    await atGoogle(other) // has a login of its own under way
    await refused(other, first.back)
    // The cookie of one login does not open another, whatever it is called.
    const state = (url: string) => new URL(url).searchParams.get('state')!
    const [mine, name] = [...jar(b)].reduce<[string, string]>(
      (found, [key, value]) => (value.startsWith(state(second.back)) ? [value, key] : found), ['', ''])
    expect(mine).not.toBe('')
    for (const key of [name, name.replace(state(second.back), state(first.back))]) {
      jar(other).clear()
      jar(other).set(key, mine)
      await refused(other, first.back)
    }
    expect(await count('session')).toBe(0)

    await first.finish((await b.open(first.back)).url)
    await refused(b, first.back)
  })
})

test('the session cookie can only come from this site, and Google tokens are not kept', async () => {
  const b = await linked('ani')
  const names = [...b.jars.get(ACCOUNTS)!.keys()]
  expect(names).toContain('__Host-accounts.session_token')
  expect(names.filter((name) => !name.startsWith('__Host-'))).toEqual([])
  await b.post('/api/auth/sign-out', {})
  await b.open((await plainLogin()).url) // a second login writes the account again
  const accounts = await sys.db.account.findMany({ select: { accessToken: true, refreshToken: true, idToken: true } })
  expect(accounts).toEqual([{ accessToken: null, refreshToken: null, idToken: null }])
})

test('a notice that could not be sent is recorded', async () => {
  const { b } = await unlinked()
  await b.post('/api/nip/kirim', { nip: NIP.ani })
  const kode = await codeFor(HP.ani)
  whatsApp.down = true
  expect((await b.post('/api/nip/kode', { kode })).status).toBe(200)
  await eventually(() => sys.db.auditLog.count({ where: { action: 'notice_not_sent', menaraId: 'm-ani' } }))
})

describe('2. the Menara ID reaches the app', () => {
  for (const app of ['suaraku', 'sigura'] as const)
    test(`${app}: first login with NIP, then a second app without typing anything`, async () => {
      const b = new Browser('google-ani')
      const page = await b.signIn(app)
      expect(page.url.pathname).toBe('/nip')
      expect(await b.session(app)).not.toHaveProperty('menaraId')
      const home = await b.link(page, NIP.ani, HP.ani)
      expect(home.url.href).toBe(`${APPS[app]}/`)
      expect((await b.session(app))?.menaraId).toBe('m-ani')

      const other = app === 'suaraku' ? 'sigura' : 'suaraku'
      b.visited = []
      await b.signIn(other)
      expect((await b.session(other))?.menaraId).toBe('m-ani')
      expect(b.visited.some((u) => u.startsWith('https://accounts.google.com'))).toBe(false)
    })

  test('plain OIDC app', async () => {
    const b = await linked('budi')
    const { url, finish } = await plainLogin()
    const tokens = await finish((await b.open(url)).url)
    expect(tokens.claims()?.menara_id).toBe('m-budi')
    expect(tokens.refresh_token).toBeUndefined()
  })
})

describe('3. ending access', () => {
  test('session ended on the server: next login needs Google again, open codes stop', async () => {
    const b = await linked('ani')
    const { url, finish } = await plainLogin()
    const at = (await b.open(url)).url
    await sys.db.session.deleteMany()
    await expect(finish(at)).rejects.toMatchObject({ code: 'OAUTH_RESPONSE_BODY_ERROR' })
    const silent = await b.open((await plainLogin({ prompt: 'none' })).url)
    expect(silent.url.searchParams.get('error')).toBe('login_required')
    b.visited = []
    await b.open((await plainLogin()).url)
    expect(b.visited.some((u) => u.startsWith('https://accounts.google.com'))).toBe(true)
  })

  test('not active in Menara: stopped with the old session and with a new Google login', async () => {
    const b = await linked('ani')
    const { url, finish } = await plainLogin()
    const at = (await b.open(url)).url
    await sys.db.pegawai.update({ where: { menaraId: 'm-ani' }, data: { status: 'PINDAH' } })
    await expect(finish(at)).rejects.toMatchObject({ error: 'access_denied' })
    expect((await b.open((await plainLogin()).url)).url.pathname).toBe('/nip')
    const fresh = new Browser('google-ani')
    expect((await fresh.open((await plainLogin()).url)).url.pathname).toBe('/nip')
    expect((await fresh.post('/api/nip/kirim', { nip: NIP.budi })).status).toBe(409)
    expect(codes(HP.budi)).toEqual([])
  })

  test('CUTI may log in', async () => {
    const b = await linked('ani')
    await sys.db.pegawai.updateMany({ data: { status: 'CUTI' } })
    const { url, finish } = await plainLogin()
    expect((await finish((await b.open(url)).url)).claims()?.menara_id).toBe('m-ani')
  })
})

// The home page is only rendered by the built server.
test.skipIf(!BUILT)('the home page links the login page of each app and says that choosing one is enough', async () => {
  const b = await linked('ani')
  const { body } = await b.open(ACCOUNTS)
  expect(body).toContain('Pilih aplikasi untuk langsung masuk.')
  expect(body).toContain(`href="${APPS.suaraku}/login"`)
  expect(body).not.toContain('logged_out')
})

describe('4. logout', () => {
  for (const app of ['suaraku', 'sigura'] as const) {
    test(`${app}: back in the app, logged out, next login asks Google`, async () => {
      const b = await linked('ani')
      await b.signIn(app)
      expect((await b.session(app))?.menaraId).toBe('m-ani')
      const page = await b.open(`${APPS[app]}/keluar`)
      expect(page.url.href).toBe(`${APPS[app]}/login?logged_out=1`)
      expect(await b.session(app)).not.toHaveProperty('menaraId')
      expect(await count('session')).toBe(0)
      b.visited = []
      await b.signIn(app)
      expect(b.visited.some((u) => u.startsWith('https://accounts.google.com'))).toBe(true)
    })

    test(`${app}: also when the login server already ended the session`, async () => {
      const b = await linked('ani')
      await b.signIn(app)
      await sys.db.session.deleteMany()
      expect((await b.open(`${APPS[app]}/keluar`)).url.href).toBe(`${APPS[app]}/login?logged_out=1`)
    })
  }

  test('an app opened before a newer login: one extra confirmation page, then back in the app', async () => {
    const b = await linked('ani')
    await b.signIn('suaraku')
    await b.signIn('sigura')
    await b.open(`${APPS.suaraku}/keluar`)
    await b.signIn('suaraku') // new login-server session, Sigura still remembers the old one
    const page = await b.open(`${APPS.sigura}/keluar`)
    expect([page.url.origin, page.status]).toEqual([ACCOUNTS, 200])
    expect(await count('session')).toBe(1)
    const r = await b.raw(`${API}/oauth2/end-session/confirm`, {
      method: 'POST',
      headers: { origin: ACCOUNTS, accept: 'text/html', 'sec-fetch-mode': 'navigate' },
      body: new URLSearchParams({ action: 'confirm' }),
    })
    expect(r.headers.get('location')).toBe(`${APPS.sigura}/login?logged_out=1`)
    expect(await count('session')).toBe(0)
  })

  // The clock of a separate server cannot be moved.
  test.skipIf(BUILT)('also when the ID token is already expired', async () => {
    const b = await linked('ani')
    await b.signIn('suaraku')
    setSystemTime(new Date(Date.now() + 13 * 60 * 60 * 1000))
    try {
      expect((await b.open(`${APPS.suaraku}/keluar`)).url.href).toBe(`${APPS.suaraku}/login?logged_out=1`)
    } finally {
      setSystemTime()
    }
  })

  test('logout returns to the login page of an app, with or without the logged-out mark, and nowhere else', async () => {
    const login = `${APPS.polos}/login`
    const elsewhere = ['https://evil.example/', `${APPS.polos}/`, `${APPS.polos}/login?logged_out=2`, 'https://evil.example/login?logged_out=1']
    const b = await linked('ani') // once: the codes per hour are limited
    for (const [to, allowed] of [[login, true], [`${login}?logged_out=1`, true], ...elsewhere.map((u) => [u, false])] as [string, boolean][]) {
      const { url, finish } = await plainLogin()
      const tokens = await finish((await b.open(url)).url)
      const out = oidc.buildEndSessionUrl(polos, { id_token_hint: tokens.id_token!, post_logout_redirect_uri: to })
      const at = (await b.open(out.href)).url
      if (allowed) expect(at.href).toBe(to)
      else expect([to, at.origin]).toEqual([to, ACCOUNTS])
    }
  })
})
