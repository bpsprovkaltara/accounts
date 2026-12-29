import { afterAll, beforeAll, expect, test } from 'bun:test'
import AxeBuilder from '@axe-core/playwright'
import { type Browser, type BrowserContext, type Page, chromium } from 'playwright'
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
}, 30_000)
afterAll(async () => {
  await chrome?.close()
  await sys?.stop()
})

/** A browser in which Google always picks this account. */
async function person(google: string, viewport = { width: 390, height: 780 }) {
  const context = await chrome.newContext({ viewport, locale: 'id-ID' })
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
  await page.waitForFunction(() => !document.querySelector('button:disabled') && !document.getAnimations().length)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${name}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([])
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}.png`, fullPage: true })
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
  await page.getByRole('button', { name: 'Masuk dengan Google' }).click()
  await page.waitForURL(`${ACCOUNTS}/nip?**`)
  await page.getByLabel('NIP').fill('1990')
  await page.getByRole('button', { name: 'Kirim kode' }).click()
  await page.getByText('NIP terdiri dari 18 angka.').waitFor()
  await look(page, 'nip-salah')
  await page.getByLabel('NIP').fill('19900101 201501 2 000')
  await page.getByRole('button', { name: 'Kirim kode' }).click()
  await page.getByLabel('Kode dari WhatsApp').fill('abc')
  await page.getByRole('button', { name: 'Hubungkan' }).click()
  await page.getByText('Kode salah atau sudah tidak berlaku.').waitFor()
  await look(page, 'kode-salah')
  await page.getByLabel('Kode dari WhatsApp').fill(await eventually(() => codes('6281100000000')[0]))
  await page.getByRole('button', { name: 'Hubungkan' }).click()
  await page.waitForURL(`${APPS.suaraku}/**`)
  expect(await session(context)).toMatchObject({ menaraId: 'm-0' })

  await page.goto(ACCOUNTS)
  await page.getByRole('heading', { name: 'Ani Contoh' }).waitFor()
  await look(page, 'beranda')
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.getByRole('link', { name: 'Halaman admin' }).click()
  await page.getByText('Akun terhubung').waitFor()
  await page.getByLabel('Cari pegawai').fill('contoh')
  await page.getByRole('button', { name: 'Cari' }).click()
  await page.getByRole('button', { name: 'Jadikan admin' }).click()
  await page.getByText('Jadikan Budi Contoh admin?').waitFor()
  await look(page, 'admin')
  await page.getByRole('button', { name: 'Ya, lanjutkan' }).click()
  await page.getByText('Admin ditambah').waitFor()
  expect(await sys.db.admin.count()).toBe(2)
}, 40_000)

test.skipIf(!BUILT)('the privacy page is open to everyone and linked from the login page', async () => {
  const { page } = await person('google-siapa-saja')
  await page.goto(`${ACCOUNTS}/masuk`)
  await page.getByRole('link', { name: 'Kebijakan privasi' }).click()
  await page.getByRole('heading', { name: 'Data yang kami simpan' }).waitFor()
  expect(new URL(page.url()).pathname).toBe('/privasi')
  await look(page, 'privasi')
}, 40_000)

test.skipIf(!BUILT)('without an app, refused, and not an admin', async () => {
  const { page } = await person('google-budi')
  await page.goto(ACCOUNTS)
  await page.getByRole('button', { name: 'Masuk dengan Google' }).click()
  await page.getByLabel('NIP').fill('199001012015012001')
  await page.getByRole('button', { name: 'Kirim kode' }).click()
  await page.getByLabel('Kode dari WhatsApp').fill(await eventually(() => codes('6281100000001')[0]))
  await page.getByRole('button', { name: 'Hubungkan' }).click()
  await page.getByRole('heading', { name: 'Budi Contoh' }).waitFor()

  await sys.db.admin.deleteMany({ where: { menaraId: 'm-1' } })
  expect((await page.goto(`${ACCOUNTS}/admin`))?.status()).toBe(404)

  await sys.db.pegawai.update({ where: { menaraId: 'm-1' }, data: { status: 'PINDAH' } })
  await pressMasuk(page)
  await page.getByRole('heading', { name: 'Akses ditutup' }).waitFor()
  await look(page, 'ditutup')
  await page.getByRole('button', { name: 'Pakai akun Google lain' }).click()
  await page.getByRole('button', { name: 'Masuk dengan Google' }).waitFor()
  expect(await sys.db.session.count({ where: { user: { link: { menaraId: 'm-1' } } } })).toBe(0)

  await page.goto(`${ACCOUNTS}/gagal?error=account_not_linked`)
  await look(page, 'gagal')
  expect((await page.goto(`${ACCOUNTS}/gagal?error=constructor`))?.status()).toBe(200)
}, 40_000)
