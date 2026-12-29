import { afterEach, beforeEach, expect, test } from 'bun:test'
import { lock } from '@/db'
import { ACCOUNTS, BUILT, Browser, codes, eventually, startAll, whatsApp } from './harness'

// Its own file, because every test ends the server.
const NIP = '199001012015012001'
const HP = '6281100000009'
let sys: Awaited<ReturnType<typeof startAll>>
let ani: Browser
beforeEach(async () => {
  if (!BUILT) return
  whatsApp.sent = []
  sys = await startAll()
  await sys.db.pegawai.create({ data: { menaraId: 'm-ani', nip: NIP, namaLengkap: 'Ani Contoh', nomorHp: HP, status: 'AKTIF' } })
  ani = new Browser('google-ani')
  await ani.open(`${ACCOUNTS}/masuk`)
}, 20_000)
afterEach(async () => {
  whatsApp.delay = 0
  if (BUILT) await sys.stop()
})
/** Well before the limit of 8 seconds, so it did not just give up. */
async function stopsInTime() {
  const start = Date.now()
  expect(await sys.terminate()).toBe(0)
  expect(Date.now() - start).toBeLessThan(4_000)
}
const audited = (action: string) => sys.db.auditLog.count({ where: { action } })

test.skipIf(!BUILT)('a deploy waits for a code that is still being sent', async () => {
  whatsApp.delay = 1_000
  expect((await ani.post('/api/nip/kirim', { nip: NIP })).status).toBe(200)
  await stopsInTime()
  expect(codes(HP)).toHaveLength(1)
  expect(await audited('code_sent')).toBe(1)
}, 20_000)

test.skipIf(!BUILT)('also when the visitor has already gone', async () => {
  const visitor = new AbortController()
  let stopped: Promise<void> | undefined
  await sys.db.$transaction(async (tx) => {
    await lock(tx, 'link_code') // the request waits for this
    const request = ani.raw(`${ACCOUNTS}/api/nip/kirim`, {
      method: 'POST', headers: { 'content-type': 'application/json', origin: ACCOUNTS }, body: JSON.stringify({ nip: NIP }), signal: visitor.signal,
    })
    await eventually(async () => (await tx.$queryRaw<unknown[]>`SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`).length)
    visitor.abort()
    await request.catch(() => null)
    await Bun.sleep(100)
    stopped = stopsInTime()
    await Bun.sleep(300)
  })
  await stopped
  expect(codes(HP)).toHaveLength(1)
  expect(await audited('code_sent')).toBe(1)
}, 20_000)

test.skipIf(!BUILT)('New Reminder hangs: the admin can still see that no code went out', async () => {
  whatsApp.delay = 20_000
  expect((await ani.post('/api/nip/kirim', { nip: NIP })).status).toBe(200)
  expect(await sys.terminate()).toBe(0)
  expect(await audited('code_not_sent')).toBe(1)
}, 20_000)
