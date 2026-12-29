import { expect, test } from 'bun:test'
import { ACCOUNTS, BUILT, Browser, codes, startAll, whatsApp } from './harness'

// Its own file, because it ends the server.
test.skipIf(!BUILT)('a deploy waits for a code that is still being sent', async () => {
  const sys = await startAll()
  try {
    await sys.db.pegawai.create({
      data: { menaraId: 'm-ani', nip: '199001012015012001', namaLengkap: 'Ani Contoh', nomorHp: '6281100000009', status: 'AKTIF' },
    })
    const b = new Browser('google-ani')
    await b.open(ACCOUNTS)
    whatsApp.delay = 1_000
    expect((await b.post('/api/nip/kirim', { nip: '199001012015012001' })).status).toBe(200)
    expect(await sys.terminate()).toBe(0)
    expect(codes('6281100000009')).toHaveLength(1)
    expect(await sys.db.auditLog.count({ where: { action: 'code_sent' } })).toBe(1)
  } finally {
    whatsApp.delay = 0
    await sys.stop()
  }
}, 20_000)
