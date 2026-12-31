import { afterAll, beforeAll, expect, test } from 'bun:test'
import AxeBuilder from '@axe-core/playwright'
import { type Browser, type BrowserContext, type BrowserContextOptions, type Page, chromium } from 'playwright'
import { saveApp } from '@/apps'
import { ACCOUNTS, APPS, BUILT, codes, eventually, startAll, whatsApp } from './harness'

// The real pages in a real browser. Set SCREENSHOTS to a folder to keep pictures.
let sys: Awaited<ReturnType<typeof startAll>>
let chrome: Browser
beforeAll(async () => {
  if (!BUILT) return
  whatsApp.sent = [] // the other tests use the same numbers
  ;[sys, chrome] = await Promise.all([startAll(), chromium.launch()])
  await sys.db.pegawai.createMany({
    data: ['Ani Contoh', 'Budi Contoh'].map((namaLengkap, i) => ({
      menaraId: `m-${i}`, nip: `19900101201501200${i}`, namaLengkap, nomorHp: `628110000000${i}`, status: 'AKTIF',
    })),
  })
  await sys.db.admin.create({ data: { menaraId: 'm-0' } })
  // The card with the longest text.
  await saveApp(sys.db, {
    clientId: 'new-reminder', name: 'New Reminders',
    redirectUris: ['http://localhost:4605/cb'], logoutUris: ['http://localhost:4605/login'],
  })
}, 30_000)
afterAll(async () => {
  await chrome?.close()
  await sys?.stop()
})

/** A browser in which Google always picks this account. */
async function person(google: string, options: BrowserContextOptions = {}) {
  const context = await chrome.newContext({ viewport: { width: 390, height: 780 }, locale: 'id-ID', ...options })
  await context.route('https://accounts.google.com/**', (route) => {
    const at = new URL(route.request().url())
    const back = new URL(at.searchParams.get('redirect_uri')!)
    back.searchParams.set('code', google)
    back.searchParams.set('state', at.searchParams.get('state')!)
    return route.fulfill({ status: 302, headers: { location: back.href } })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5_000)
  return { context, page }
}
async function look(page: Page, name: string) {
  // A button that has just become usable is still fading in, with too little contrast.
  const still = () => page.waitForFunction(() => !document.querySelector('button:disabled, [data-wait]') && !document.getAnimations().length)
  const before = page.viewportSize()!
  for (const [size, viewport] of Object.entries({ ponsel: { width: 390, height: 844 }, laptop: { width: 1440, height: 900 } })) {
    await page.setViewportSize(viewport)
    // What is below the screen waits until someone scrolls to it.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y)
        await new Promise((next) => setTimeout(next, 50))
      }
      window.scrollTo(0, 0)
    })
    await still()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => `${name} ${size}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([])
    expect([name, size, await page.evaluate(() => document.documentElement.scrollWidth)]).toEqual([name, size, viewport.width])
    if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}-${size}.png`, fullPage: true })
  }
  await page.setViewportSize(before)
}
// Laptops and phones, with the bars of the browser in view.
const SCREENS = [[1920, 945], [1536, 730], [1440, 789], [1366, 641], [1280, 580], [412, 915], [390, 844], [390, 664], [360, 616]] as const
/** The login card stays on one screen; on a smaller one it scrolls and nothing is cut off. */
async function fits(page: Page, name: string) {
  const before = page.viewportSize()!
  const height = () => page.evaluate(() => document.documentElement.scrollHeight)
  for (const [width, screen] of SCREENS) {
    await page.setViewportSize({ width, height: screen })
    expect([name, width, screen, await height()]).toEqual([name, width, screen, screen])
  }
  await page.setViewportSize({ width: 360, height: 320 })
  expect(await height()).toBeGreaterThan(320)
  const end = page.getByRole('link', { name: 'Kebijakan privasi' })
  await end.scrollIntoViewIfNeeded()
  const box = (await end.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(320)
  await page.setViewportSize(before)
}
const session = async (context: BrowserContext) => (await context.request.get(`${APPS.suaraku}/api/auth/session`)).json()
async function pressMasuk(page: Page) {
  await page.goto(`${APPS.suaraku}/api/auth/signin`)
  await page.getByRole('button', { name: /Accounts/ }).click()
}

test.skipIf(!BUILT)('first login from an app: Google, NIP, wrong code, right code, back in the app', async () => {
  const { context, page } = await person('google-ani')
  await pressMasuk(page)
  await page.waitForURL(`${ACCOUNTS}/masuk?**`)
  await look(page, 'masuk')
  await fits(page, 'masuk')
  await page.getByRole('button', { name: 'Masuk dengan Google' }).click()
  await page.waitForURL(`${ACCOUNTS}/nip?**`)
  await page.getByLabel('NIP').fill('1990')
  await page.getByRole('button', { name: 'Kirim kode' }).click()
  await page.getByText('NIP terdiri dari 18 angka.').waitFor()
  await look(page, 'nip-salah')
  await fits(page, 'nip-salah')
  await page.getByLabel('NIP').fill('19900101 201501 2 000')
  await page.getByRole('button', { name: 'Kirim kode' }).click()
  await page.getByText('Jika NIP').waitFor()
  await look(page, 'kode')
  await fits(page, 'kode')
  await page.getByLabel('Kode dari WhatsApp').fill('abc')
  await page.getByRole('button', { name: 'Hubungkan' }).click()
  await page.getByText('Kode salah atau sudah tidak berlaku.').waitFor()
  await look(page, 'kode-salah')
  await fits(page, 'kode-salah')
  await page.getByLabel('Kode dari WhatsApp').fill(await eventually(() => codes('6281100000000')[0]))
  await page.getByRole('button', { name: 'Hubungkan' }).click()
  await page.waitForURL(`${APPS.suaraku}/**`)
  expect(await session(context)).toMatchObject({ menaraId: 'm-0' })

  await page.goto(ACCOUNTS)
  await page.getByRole('heading', { name: 'Mau buka yang mana?' }).waitFor()
  expect(await page.getByRole('link', { name: 'suaraku' }).getAttribute('href')).toBe(`${APPS.suaraku}/login`)
  await page.getByText('Pilih aplikasi untuk langsung masuk.').waitFor()
  expect(await page.getByRole('img').count()).toBe(0) // pictures say nothing extra to a screen reader
  await look(page, 'beranda')
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.getByText('Ani Contoh').waitFor()
  await page.getByRole('link', { name: 'Kejadian' }).click()
  await page.getByRole('listitem').getByText('Akun terhubung').waitFor()
  await look(page, 'kejadian')
  await page.getByLabel('Jenis kejadian').selectOption('Akun terhubung')
  await page.getByRole('button', { name: 'Cari' }).click()
  await page.getByRole('listitem').getByText('Kode dikirim').waitFor({ state: 'detached' })
  await page.getByLabel('Cari nama').fill('tidak ada')
  await page.getByRole('button', { name: 'Cari' }).click()
  await page.getByText('Tidak ada kejadian yang cocok.').waitFor()
  await page.getByRole('link', { name: 'Pegawai' }).click()
  await page.getByText('1 dari 2').waitFor()
  await page.getByLabel('Cari pegawai').fill('contoh')
  const [asked] = await Promise.all([
    page.waitForRequest((r) => r.method() === 'POST'),
    page.getByRole('button', { name: 'Cari' }).click(),
  ])
  // The same call again: from another website, and from someone who is not logged in.
  const again = async (from: BrowserContext, headers: Record<string, string>) => {
    const own = await asked.allHeaders()
    delete own.cookie // each context sends its own
    delete own['sec-fetch-site'] // older browsers do not send it
    const r = await from.request.post(asked.url(), { headers: { ...own, ...headers }, data: asked.postData()! })
    return { status: r.status(), body: await r.text() }
  }
  expect(await again(context, {})).toMatchObject({ status: 200, body: expect.stringContaining('Budi Contoh') })
  expect((await again(context, { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' })).status).toBe(403)
  expect((await again(context, { origin: 'https://evil.example' })).status).toBe(403)
  // Behind a proxy the server sees another address than the browser: only PUBLIC_URL counts.
  expect((await again(context, { host: 'proxy.example' })).status).toBe(200)
  expect((await again(context, { host: 'evil.example', origin: 'http://evil.example' })).status).toBe(403)
  const { body: stranger } = await again((await person('google-siapa-saja')).context, {})
  expect(stranger).toContain('Internal error')
  expect(stranger).not.toMatch(/Not an admin|Contoh/)
  await page.getByRole('button', { name: 'Jadikan admin' }).click()
  await page.getByText('Jadikan Budi Contoh admin?').waitFor()
  await look(page, 'pegawai')
  await page.getByRole('button', { name: 'Ya, lanjutkan' }).click()
  await page.getByRole('button', { name: 'Hapus admin' }).waitFor()
  await page.getByRole('link', { name: 'Kejadian' }).click()
  await page.getByRole('listitem').getByText('Admin ditambah').waitFor()
  expect(await sys.db.admin.count()).toBe(2)

  await page.getByRole('link', { name: 'Aplikasi' }).click()
  await page.getByRole('heading', { name: 'Aplikasi' }).waitFor()
  await page.getByText('Halaman login tidak bisa dibuka (menjawab 500)').waitFor()
  await look(page, 'aplikasi')
  // The whole menu fits on the narrowest phone.
  await page.setViewportSize({ width: 320, height: 640 })
  const last = (await page.getByRole('link', { name: 'Kejadian' }).boundingBox())!
  expect(last.x + last.width).toBeLessThanOrEqual(320)
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.getByRole('button', { name: 'Tambah aplikasi' }).click()
  await page.getByLabel('Nama').fill('Aplikasi Baru')
  await page.getByLabel('ID aplikasi').fill('suaraku')
  await page.getByLabel('Alamat kembali').fill('https://baru.example/api/auth/callback/accounts')
  await page.getByText('ada di https://baru.example/login.').waitFor()
  await page.getByRole('button', { name: 'Simpan' }).click()
  await page.getByText('ID ini sudah dipakai').waitFor()
  await look(page, 'aplikasi-tambah')
  await page.getByLabel('ID aplikasi').fill('baru')
  await page.getByLabel('Keterangan singkat').fill('Untuk uji')
  await page.getByLabel('Logo').setInputFiles({ name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('bukan gambar') })
  await page.getByText('Logo ini tidak bisa dipakai.').waitFor()
  await page.getByLabel('Logo').setInputFiles('src/assets/icon.svg')
  await page.locator('form img[src^="data:"]').waitFor()
  await page.getByRole('button', { name: 'Simpan' }).click()
  await page.getByRole('heading', { name: 'Secret untuk Aplikasi Baru' }).waitFor()
  await page.getByText('ID: baru').waitFor()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ACCOUNTS })
  await page.getByRole('button', { name: 'Salin' }).click()
  await page.getByText('Tersalin.').waitFor()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    new RegExp(`^ACCOUNTS_URL=${ACCOUNTS}\nACCOUNTS_CLIENT_ID=baru\nACCOUNTS_CLIENT_SECRET=[0-9a-f]{64}$`),
  )
  await look(page, 'aplikasi-secret')
  await page.getByRole('button', { name: 'Sudah disimpan, tutup' }).click()
  // Only the server's own picture is left now, and it opens.
  const logo = page.locator('li img[src^="/api/logo/baru"]')
  expect(await logo.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBe(192)
  await page.getByRole('link', { name: 'Beranda' }).click()
  await page.getByText('Untuk uji').waitFor()
  await look(page, 'beranda-logo')
  await page.getByRole('link', { name: 'Aplikasi', exact: true }).click()
  await page.getByRole('button', { name: 'Ubah Aplikasi Baru' }).click()
  await page.getByLabel('Tampilkan di beranda').uncheck()
  await page.getByLabel('Alamat kembali').fill('https://pindah.example/cb')
  await page.getByRole('button', { name: 'Simpan' }).click()
  await page.getByText('https://pindah.example/cb').waitFor()
  await page.getByText('Tidak di beranda').waitFor()
  await page.getByRole('button', { name: 'Matikan Aplikasi Baru' }).click()
  await look(page, 'aplikasi-matikan')
  await page.getByRole('button', { name: 'Ya, lanjutkan' }).click()
  await page.getByText('Mati', { exact: true }).waitFor()
  await page.reload()
  expect(await page.getByText('ACCOUNTS_CLIENT_SECRET').count()).toBe(0)
  await page.getByRole('link', { name: 'Kejadian' }).click()
  await page.getByRole('listitem').getByText('Aplikasi dimatikan').waitFor()

  await page.getByRole('link', { name: 'Riwayat masuk' }).click()
  await page.getByText('Chrome di Linux').waitFor()
  await look(page, 'riwayat')
  await page.getByRole('button', { name: 'Keluar dari semua perangkat' }).click()
  await page.getByRole('button', { name: 'Ya, lanjutkan' }).click()
  await page.getByRole('heading', { name: 'Satu kartu untuk semua.' }).waitFor()
  expect(await sys.db.session.count({ where: { user: { link: { menaraId: 'm-0' } } } })).toBe(0)
}, 120_000)

test.skipIf(!BUILT)('the privacy page is open to everyone and linked from the login page', async () => {
  const { page } = await person('google-siapa-saja')
  await page.goto(`${ACCOUNTS}/masuk`)
  await page.getByRole('link', { name: 'Kebijakan privasi' }).click()
  await page.getByRole('heading', { name: 'Data yang kami simpan' }).waitFor()
  expect(new URL(page.url()).pathname).toBe('/privasi')
  await look(page, 'privasi')
}, 40_000)

test.skipIf(!BUILT)('the cards on the landing page swing, and stay still for people who want less motion', async () => {
  const sway = (page: Page) => page.evaluate(() => document.querySelector<HTMLElement>('.fan')!.style.getPropertyValue('--sway-0'))
  const { page } = await person('google-siapa-saja')
  await page.goto(ACCOUNTS)
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.fan')!.style.getPropertyValue('--sway-0'))
  expect(await page.locator('[data-wait]').count()).toBeGreaterThan(0)

  const { page: calm } = await person('google-siapa-saja', { reducedMotion: 'reduce' })
  await calm.goto(ACCOUNTS)
  await calm.waitForLoadState('networkidle')
  expect(await sway(calm)).toBe('')
  expect(await calm.locator('[data-wait]').count()).toBe(0)
  expect(await calm.evaluate(() => document.getAnimations().length)).toBe(0)
  await calm.getByRole('link', { name: 'Masuk ke Accounts' }).click()
  await calm.getByRole('button', { name: 'Masuk dengan Google' }).waitFor()
}, 40_000)

test.skipIf(!BUILT)('without an app, refused, and not an admin', async () => {
  const { page } = await person('google-budi')
  await page.goto(ACCOUNTS)
  await page.getByRole('heading', { name: 'Satu kartu untuk semua.' }).waitFor()
  await look(page, 'landing')
  await page.getByRole('link', { name: 'Masuk ke Accounts' }).click()
  await page.getByRole('button', { name: 'Masuk dengan Google' }).click()
  await page.getByLabel('NIP').fill('199001012015012001')
  await page.getByRole('button', { name: 'Kirim kode' }).click()
  await page.getByLabel('Kode dari WhatsApp').fill(await eventually(() => codes('6281100000001')[0]))
  await page.getByRole('button', { name: 'Hubungkan' }).click()
  await page.getByRole('heading', { name: 'Mau buka yang mana?' }).waitFor()

  await sys.db.admin.deleteMany({ where: { menaraId: 'm-1' } })
  await page.goto(ACCOUNTS)
  await page.getByRole('link', { name: 'suaraku' }).waitFor()
  expect(await page.getByRole('link', { name: /Pegawai|Aplikasi|Kejadian/ }).count()).toBe(0)
  for (const path of ['/admin', '/aplikasi', '/kejadian']) expect((await page.goto(ACCOUNTS + path))?.status()).toBe(404)

  await sys.db.pegawai.update({ where: { menaraId: 'm-1' }, data: { status: 'PINDAH' } })
  await pressMasuk(page)
  await page.getByRole('heading', { name: 'Akses ditutup' }).waitFor()
  await look(page, 'ditutup')
  await fits(page, 'ditutup')
  await page.getByRole('button', { name: 'Pakai akun Google lain' }).click()
  await page.getByRole('button', { name: 'Masuk dengan Google' }).waitFor()
  expect(await sys.db.session.count({ where: { user: { link: { menaraId: 'm-1' } } } })).toBe(0)

  await page.goto(`${ACCOUNTS}/gagal?error=account_not_linked`)
  await look(page, 'gagal')
  await fits(page, 'gagal')
  expect((await page.goto(`${ACCOUNTS}/gagal?error=constructor`))?.status()).toBe(200)
}, 40_000)

test.skipIf(!BUILT)('every answer has the security headers, and no cache keeps a personal page', async () => {
  const html = await (await fetch(`${ACCOUNTS}/masuk`)).text()
  const css = /href="(\/[^"]+\.css)"/.exec(html)![1]!
  const icons = [...html.matchAll(/<link rel="(?:apple-touch-)?icon"[^>]*href="([^"]+)"/g)].map((link) => link[1]!)
  expect(icons).toHaveLength(3)
  const expected: [string, number, RegExp?][] = [
    ['/', 200, /no-store/],
    ['/nip', 200, /no-store/],
    ['/admin', 404, /no-store/],
    ['/aplikasi', 404, /no-store/],
    ['/kejadian', 404, /no-store/],
    ['/api/logo/tidak-ada', 404],
    ['/tidak-ada', 404, /no-store/],
    ['/masuk', 200],
    ['/api/auth/jwks', 200],
    ['/api/auth/link-social', 404],
    ...[css, ...icons].map((path): [string, number, RegExp] => [path, 200, /immutable/]),
  ]
  for (const [path, status, cache = /^/] of expected) {
    const { headers, status: got } = await fetch(`${ACCOUNTS}${path}`, { redirect: 'manual' })
    expect([path, got]).toEqual([path, status])
    expect(headers.get('cache-control') ?? '').toMatch(cache)
    expect(headers.get('content-security-policy')).toBe("frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
    expect(headers.get('strict-transport-security')).toBe('max-age=31536000')
    expect(headers.get('x-content-type-options')).toBe('nosniff')
    expect(headers.get('referrer-policy')).toBe('same-origin')
  }
})

test.skipIf(!BUILT)('odd requests get a plain refusal, not a page or details', async () => {
  for (const method of ['POST', 'OPTIONS']) expect((await fetch(`${ACCOUNTS}/api/health`, { method })).status).toBe(404)
  const r = await fetch(`${ACCOUNTS}/masuk`, { headers: { host: 'a b' } })
  expect([r.status, r.headers.get('x-content-type-options')]).toEqual([500, 'nosniff'])
})

test.skipIf(!BUILT)('the address of a login page stays exactly as the server signed it', async () => {
  const { page } = await person('google-siapa-saja')
  const query = 'state=007&n=1.0&scope=openid+profile&x=%7E%20&r=a&r=b&j=%7B%20%22b%22%3A1%7D&kosong=&sig=a%2Bb%2F%3D'
  for (const path of ['/masuk', '/nip', '/masuk/', '/nip/']) {
    const response = await page.goto(`${ACCOUNTS}${path}?${query}`)
    expect(response?.request().redirectedFrom()).toBeNull()
    await page.waitForLoadState('networkidle')
    expect(await page.evaluate(() => window.location.search)).toBe(`?${query}`)
  }
}, 40_000)
