import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test'
import { addAdmin, addApp, adminId, changeApp, listApps, recentAudit, removeAdmin, renewSecret, resetLink, searchPegawai, switchApp } from '@/admin'
import { connectedApps, saveApp } from '@/apps'
import { ACCOUNTS, APPS, Browser, startAll } from './harness'

let sys: Awaited<ReturnType<typeof startAll>>
beforeAll(async () => void (sys = await startAll()))
afterAll(() => sys.stop())

beforeEach(async () => {
  await sys.db.user.deleteMany()
  await sys.db.auditLog.deleteMany()
  await sys.db.admin.deleteMany()
  await sys.db.pegawai.deleteMany()
  await sys.db.pegawai.createMany({
    data: ['ani', 'budi', 'citra'].map((name, i) => ({
      menaraId: `m-${name}`, nip: `19900101201501200${i}`, namaLengkap: `${name} contoh`, nomorHp: `628110000000${i}`, status: 'AKTIF',
    })),
  })
  await sys.db.admin.create({ data: { menaraId: 'm-ani' } })
  await sys.person('ani', 'm-ani')
  await sys.person('budi', 'm-budi')
  await sys.person('belum') // logged in with Google, no pegawai
})
const actions = async () => (await sys.db.auditLog.findMany({ orderBy: { id: 'asc' } })).map((a) => [a.action, a.actorId, a.menaraId])

const baru = { clientId: 'baru', name: 'Baru', callback: 'https://baru.example/cb' }

test('only an active admin may do anything', async () => {
  const before = await sys.db.oauthClient.findMany({ orderBy: { clientId: 'asc' } })
  await sys.db.admin.create({ data: { menaraId: 'm-citra' } })
  await sys.person('citra', 'm-citra')
  await sys.db.pegawai.update({ where: { menaraId: 'm-citra' }, data: { status: 'PINDAH' } })
  for (const user of ['budi', 'belum', 'citra', 'tidak-ada'])
    for (const attempt of [
      () => searchPegawai(sys.db, user, 'contoh'),
      () => recentAudit(sys.db, user),
      () => resetLink(sys.db, user, 'm-ani'),
      () => addAdmin(sys.db, user, 'm-budi'),
      () => removeAdmin(sys.db, user, 'm-ani'),
      () => listApps(sys.db, user),
      () => addApp(sys.db, user, ACCOUNTS, baru),
      () => changeApp(sys.db, user, ACCOUNTS, { ...baru, clientId: 'polos' }),
      () => renewSecret(sys.db, user, 'polos'),
      () => switchApp(sys.db, user, 'polos', false),
    ])
      await expect(attempt()).rejects.toThrow('Not an admin')
  expect(await sys.db.oauthClient.findMany({ orderBy: { clientId: 'asc' } })).toEqual(before)
  expect(await sys.db.pegawaiLink.count()).toBe(3)
  expect(await sys.db.admin.count()).toBe(2)
  expect(await adminId(sys.db, 'ani')).toBe('m-ani')
})

test('search finds by name and by the start of the NIP, and never shows the number', async () => {
  const found = await searchPegawai(sys.db, 'ani', 'BUDI')
  expect(found).toEqual([
    { menaraId: 'm-budi', nama: 'budi contoh', nip: '199001012015012001', status: 'AKTIF', adaNomor: true, google: 'budi@example.com', admin: false },
  ])
  expect(await searchPegawai(sys.db, 'ani', '19900101')).toHaveLength(3)
  expect(await searchPegawai(sys.db, 'ani', 'co')).toEqual([])
})

test('the home page gets the apps that are on, by name, and nothing else about them', async () => {
  const all = (['polos', 'sigura', 'suaraku'] as const).map((id) => ({ id, name: id, url: `${APPS[id]}/login` }))
  expect(await connectedApps(sys.db)).toEqual(all)
  await sys.db.oauthClient.update({ where: { clientId: 'polos' }, data: { disabled: true } })
  try {
    expect(await connectedApps(sys.db)).toEqual(all.slice(1))
  } finally {
    await sys.db.oauthClient.update({ where: { clientId: 'polos' }, data: { disabled: false } })
  }
})

test('an app is only saved with its own login page, and an older address still links to it', async () => {
  const input = { clientId: 'polos', name: 'polos', redirectUris: [`${APPS.polos}/cb`] }
  const before = await sys.db.oauthClient.findUniqueOrThrow({ where: { clientId: 'polos' } })
  for (const path of ['/', '/login/', '/login?logged_out=1', '/login?lang=id'])
    await expect(saveApp(sys.db, { ...input, logoutUris: [`${APPS.polos}${path}`] })).rejects.toThrow('/login')
  await expect(saveApp(sys.db, { ...input, logoutUris: ['https://evil.example/login'] })).rejects.toThrow('/login')
  expect(await sys.db.oauthClient.findUniqueOrThrow({ where: { clientId: 'polos' } })).toEqual(before)

  const where = { clientId: 'polos' }
  await sys.db.oauthClient.update({ where, data: { postLogoutRedirectUris: [`${APPS.polos}/`] } })
  try {
    expect((await connectedApps(sys.db)).find((app) => app.id === 'polos')?.url).toBe(`${APPS.polos}/login`)
  } finally {
    await sys.db.oauthClient.update({ where, data: { postLogoutRedirectUris: before.postLogoutRedirectUris } })
  }
})

/** What the login server says to an app with this secret; the code itself is made up. */
const knock = async (clientId: string, secret: string) => {
  const r = await new Browser('x').raw(`${ACCOUNTS}/api/auth/oauth2/token`, {
    method: 'POST',
    headers: { authorization: `Basic ${btoa(`${clientId}:${secret}`)}` },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: 'x', redirect_uri: baru.callback, code_verifier: 'x'.repeat(43) }),
  })
  return ((await r.json()) as { error: string }).error
}
/** Where a person lands who opens this app. */
const openApp = async (clientId: string, redirect_uri: string) => {
  const query = new URLSearchParams({
    client_id: clientId, redirect_uri, response_type: 'code', scope: 'openid', state: 'x', nonce: 'x',
    code_challenge: 'x'.repeat(43), code_challenge_method: 'S256',
  })
  const r = await new Browser('x').raw(`${ACCOUNTS}/api/auth/oauth2/authorize?${query}`)
  return new URL(r.headers.get('location') ?? '/refused', ACCOUNTS).pathname
}

test('an app added by an admin works; then a new address, a new secret, off and on', async () => {
  const { db } = sys
  try {
    const added = await addApp(db, 'ani', ACCOUNTS, baru)
    const first = added.secret!
    expect(await knock('baru', first)).toBe('invalid_grant') // the secret is right, only the code is not
    expect(await knock('baru', 'salah')).toBe('invalid_client')
    expect(await openApp('baru', baru.callback)).toBe('/masuk')

    const callback = 'https://pindah.example/cb'
    expect(await changeApp(db, 'ani', ACCOUNTS, { ...baru, name: 'Baru Sekali', callback })).toEqual({})
    expect(await openApp('baru', baru.callback)).not.toBe('/masuk')
    expect(await openApp('baru', callback)).toBe('/masuk')
    expect(await knock('baru', first)).toBe('invalid_grant')
    expect(await connectedApps(db)).toContainEqual({ id: 'baru', name: 'Baru Sekali', url: 'https://pindah.example/login' })

    await switchApp(db, 'ani', 'baru', false)
    await switchApp(db, 'ani', 'baru', false)
    const { secret } = await renewSecret(db, 'ani', 'baru')
    expect(await listApps(db, 'ani')).toContainEqual({ clientId: 'baru', name: 'Baru Sekali', callback, on: false })
    expect(await openApp('baru', callback)).not.toBe('/masuk')
    expect(await knock('baru', secret)).toBe('invalid_client')
    expect((await connectedApps(db)).map((app) => app.id)).not.toContain('baru')
    await switchApp(db, 'ani', 'baru', true)
    expect(await openApp('baru', callback)).toBe('/masuk')
    expect(await knock('baru', first)).toBe('invalid_client')
    expect(await knock('baru', secret)).toBe('invalid_grant')

    const log = await db.auditLog.findMany({ orderBy: { id: 'asc' } })
    expect(log.map((a) => [a.action, a.actorId, a.detail])).toEqual([
      ['app_saved', 'm-ani', `baru: ${baru.callback}`],
      ['app_saved', 'm-ani', `baru: ${callback}`],
      ['app_off', 'm-ani', 'baru'],
      ['app_secret', 'm-ani', 'baru'],
      ['app_on', 'm-ani', 'baru'],
    ])
    expect(JSON.stringify([await listApps(db, 'ani'), await db.oauthClient.findMany(), log.map((a) => a.detail)])).not.toContain(secret)
  } finally {
    await db.oauthClient.deleteMany({ where: { clientId: 'baru' } })
  }
})

test('an app is refused with an ID that exists or an address that cannot work', async () => {
  const before = await sys.db.oauthClient.findMany({ orderBy: { clientId: 'asc' } })
  expect(await addApp(sys.db, 'ani', ACCOUNTS, { ...baru, clientId: 'polos' })).toEqual({ problem: 'used' })
  for (const callback of ['', 'baru.example/cb', 'http://baru.example/cb', 'https://baru.example', 'https://a:b@baru.example/cb', 'https://*.example/cb', 'https://baru.example/cb#x', 'javascript:alert(1)']) {
    expect(await addApp(sys.db, 'ani', ACCOUNTS, { ...baru, callback })).toEqual({ problem: 'address' })
    expect(await changeApp(sys.db, 'ani', ACCOUNTS, { ...baru, clientId: 'polos', callback })).toEqual({ problem: 'address' })
  }
  // Plain http only for a server on the same machine.
  expect(await addApp(sys.db, 'ani', 'https://accounts.example', { ...baru, callback: 'http://localhost:3000/cb' })).toEqual({ problem: 'address' })
  await expect(changeApp(sys.db, 'ani', ACCOUNTS, { ...baru, clientId: 'tidak-ada' })).rejects.toThrow()
  expect(await sys.db.oauthClient.findMany({ orderBy: { clientId: 'asc' } })).toEqual(before)
  expect(await actions()).toEqual([])
})

test('reset: the Google account, its sessions and the link are gone, and it is recorded', async () => {
  await resetLink(sys.db, 'ani', 'm-budi')
  expect(await sys.db.user.count({ where: { id: 'budi' } })).toBe(0)
  expect(await sys.db.session.count({ where: { userId: 'budi' } })).toBe(0)
  expect(await sys.db.pegawai.count({ where: { menaraId: 'm-budi' } })).toBe(1)
  await resetLink(sys.db, 'ani', 'm-budi') // nothing left to do, nothing recorded
  expect(await actions()).toEqual([['link_reset', 'm-ani', 'm-budi']])
})

test('admins add and remove each other, but not themselves', async () => {
  await addAdmin(sys.db, 'ani', 'm-budi')
  await addAdmin(sys.db, 'ani', 'm-budi')
  await removeAdmin(sys.db, 'ani', 'm-ani')
  expect(await sys.db.admin.count()).toBe(2)
  await removeAdmin(sys.db, 'budi', 'm-ani')
  expect(await adminId(sys.db, 'ani')).toBeNull()
  expect(await actions()).toEqual([['admin_added', 'm-ani', 'm-budi'], ['admin_removed', 'm-budi', 'm-ani']])
  expect((await recentAudit(sys.db, 'budi'))[0]).toMatchObject({ action: 'admin_removed', oleh: 'budi contoh', tentang: 'ani contoh' })
})

test('two admins removing each other at the same moment: one stays', async () => {
  for (let i = 0; i < 10; i++) {
    await sys.db.admin.createMany({ data: [{ menaraId: 'm-ani' }, { menaraId: 'm-budi' }], skipDuplicates: true })
    await Promise.allSettled([removeAdmin(sys.db, 'ani', 'm-budi'), removeAdmin(sys.db, 'budi', 'm-ani')])
    expect(await sys.db.admin.count()).toBe(1)
  }
})

test('someone deleted in Menara can still be found while an account is linked', async () => {
  await sys.db.pegawai.updateMany({ where: { menaraId: { in: ['m-budi', 'm-citra'] } }, data: { deleted: true } })
  expect(await searchPegawai(sys.db, 'ani', 'contoh')).toMatchObject([{ menaraId: 'm-ani' }, { menaraId: 'm-budi', status: 'DIHAPUS' }])
})

test('an admin login through Google is recorded, another login is not', async () => {
  const login = async (google: string) => {
    const b = new Browser(google)
    const r = await b.post('/api/auth/sign-in/social', { provider: 'google', callbackURL: '/' })
    await b.open(((await r.json()) as { url: string }).url)
    return sys.db.account.findFirstOrThrow({ where: { accountId: google } })
  }
  const { userId } = await login('google-citra')
  expect(await actions()).toEqual([])
  await sys.db.pegawaiLink.create({ data: { userId, menaraId: 'm-citra' } })
  await login('google-citra')
  expect(await actions()).toEqual([])
  await sys.db.admin.create({ data: { menaraId: 'm-citra' } })
  await login('google-citra')
  expect(await actions()).toEqual([['admin_login', 'm-citra', 'm-citra']])
})

test('limits per address: a busy office is fine, a flood is not', async () => {
  const office = new Browser('x')
  const start = () => office.post('/api/auth/sign-in/social', { provider: 'google', callbackURL: '/' })
  const answers = (await Promise.all(Array.from({ length: 70 }, start))).map((r) => r.status)
  expect(answers.filter((s) => s === 200)).toHaveLength(60)
  expect(answers.filter((s) => s === 429)).toHaveLength(10)
  // Opening an app every second must not add up to a refusal.
  const url = `${ACCOUNTS}/api/auth/oauth2/authorize`
  const opened = await Promise.all(Array.from({ length: 100 }, () => office.raw(url)))
  expect(opened.filter((r) => r.status === 429)).toHaveLength(0)
  expect((await new Browser('y').post('/api/auth/sign-in/social', { provider: 'google', callbackURL: '/' })).status).toBe(200)
})

test('the server log: a database error only by its name', async () => {
  const spies = (['log', 'info', 'warn', 'error'] as const).map((level) => spyOn(console, level).mockImplementation(() => {}))
  let lines = ''
  try {
    await sys.db.$executeRaw`ALTER TABLE jwks RENAME TO away_jwks`
    await sys.db.$executeRaw`ALTER TABLE account RENAME TO away_account`
    await new Browser('google-rahasia').open(`${ACCOUNTS}/masuk`).catch(() => null)
    await sys.auth.handler(new Request(`${ACCOUNTS}/api/auth/jwks`)).catch(() => null)
    const { logger } = await sys.auth.$context
    logger.error('login', { email: 'rahasia@example.com', error: Object.assign(new Error('rahasia'), { name: 'Dalam' }) })
    lines = Bun.inspect(spies.flatMap((spy) => spy.mock.calls))
  } finally {
    for (const spy of spies) spy.mockRestore()
    await sys.db.$executeRaw`ALTER TABLE IF EXISTS away_account RENAME TO account`
    await sys.db.$executeRaw`ALTER TABLE IF EXISTS away_jwks RENAME TO jwks`
  }
  expect(lines).toContain('PrismaClientKnownRequestError P2021')
  expect(lines).toContain('Dalam')
  expect(lines).not.toMatch(/rahasia|invocation|does not exist/)
})
