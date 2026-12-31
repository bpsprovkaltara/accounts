import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test'
import { syncIsFresh, syncMenara } from '@/menara-sync'
import { menara, outside, startAll } from './harness'

let sys: Awaited<ReturnType<typeof startAll>>
beforeAll(async () => void (sys = await startAll()))
afterAll(() => sys.stop())

const ID = { ani: '00000000-0000-4000-8000-000000000001', budi: '00000000-0000-4000-8000-000000000002', citra: '00000000-0000-4000-8000-000000000003' }
const person = (name: keyof typeof ID, extra: object = {}) => ({
  id: ID[name], nip: `19900101201501200${Object.keys(ID).indexOf(name)}`, namaLengkap: name, nomorHp: '0811-0000-0001',
  status: 'AKTIF', deleted: false, alamat: 'a field we do not know', ...extra,
})
const sync = () => syncMenara(sys.db, outside)
const row = (name: keyof typeof ID) => sys.db.pegawai.findUniqueOrThrow({ where: { menaraId: ID[name] } })

beforeEach(async () => {
  await sys.db.user.deleteMany()
  await sys.db.auditLog.deleteMany()
  await sys.db.pegawai.deleteMany()
  await sys.db.syncState.deleteMany()
  Object.assign(menara, { people: [person('ani'), person('budi'), person('citra')], total: undefined, status: 200, requests: 0, endless: false })
})

test('loads every page and stores numbers in one form', async () => {
  expect(await syncIsFresh(sys.db)).toBe(false)
  expect(await sync()).toEqual({ total: 3, ended: 0 })
  expect(menara.requests).toBe(2)
  expect(await row('citra')).toMatchObject({ namaLengkap: 'citra', nomorHp: '6281100000001', deleted: false })
  expect(await syncIsFresh(sys.db)).toBe(true)
})

test('a number: absent keeps ours, null clears it, nonsense is not used', async () => {
  await sync()
  menara.people = [person('ani', { nomorHp: undefined }), person('budi', { nomorHp: null }), person('citra', { nomorHp: '021 555' })]
  await sync()
  expect([(await row('ani')).nomorHp, (await row('budi')).nomorHp, (await row('citra')).nomorHp]).toEqual(['6281100000001', null, null])
})

test('losing access ends the login, for a status and for someone who is gone; CUTI stays', async () => {
  await sync()
  for (const name of ['ani', 'budi', 'citra'] as const) await sys.person(name, ID[name])
  menara.people = [person('ani', { status: 'PINDAH' }), person('citra', { status: 'CUTI' })]
  expect(await sync()).toEqual({ total: 2, ended: 2 })
  expect((await sys.db.session.findMany()).map((s) => s.userId)).toEqual(['citra'])
  expect((await row('budi')).deleted).toBe(true)
  expect((await sys.db.auditLog.findMany()).map((a) => a.detail).sort()).toEqual(['PINDAH', 'deleted'])
  await sync() // recorded once
  expect(await sys.db.auditLog.count()).toBe(2)

  menara.people = [person('ani'), person('budi'), person('citra')]
  await sync() // back again: the link is still there
  expect((await row('budi')).deleted).toBe(false)
  expect(await sys.db.pegawaiLink.count()).toBe(3)
})

test('the list of logins is kept for 90 days', async () => {
  await sys.person('ani')
  const daysAgo = (days: number) => ({ userId: 'ani', at: new Date(Date.now() - days * 86_400_000) })
  await sys.db.loginLog.createMany({ data: [daysAgo(91), daysAgo(89)] })
  await sync()
  expect(await sys.db.loginLog.count()).toBe(1)
})

test('an empty, short, broken or refused answer changes nothing', async () => {
  await sync()
  await sys.person('ani', ID.ani)
  const cases = [
    { people: [] },
    { total: 4 },
    { people: [person('ani', { status: 'PINDAH' }), person('budi', { id: 'x' })] },
    { status: 500 },
  ]
  for (const change of cases) {
    Object.assign(menara, { people: [person('ani', { status: 'PINDAH' })], total: undefined, status: 200 }, change)
    await expect(sync()).rejects.toThrow('Menara')
    expect((await row('ani')).status).toBe('AKTIF')
    expect(await sys.db.session.count()).toBe(1)
  }
})

test('an error never quotes personal data', async () => {
  menara.people = [person('ani', { id: 'rahasia' })]
  await expect(sync()).rejects.toThrow(/^Menara answer is not valid: data\.0\.id$/)
})

test('a mistyped NIP does not stop the changes of the others', async () => {
  await sync()
  await sys.person('ani', ID.ani)
  menara.people = [person('ani', { status: 'PENSIUN' }), person('budi', { nip: '12345' }), person('citra', { nip: '' })]
  expect(await sync()).toEqual({ total: 3, ended: 1 })
  expect(await sys.db.session.count()).toBe(0)
})

test('an answer that misses more than half of the office changes nothing', async () => {
  const office = Array.from({ length: 20 }, (_, i) => person('ani', { id: `00000000-0000-4000-8000-0000000001${10 + i}` }))
  menara.people = office
  await sync()
  menara.people = office.slice(0, 9)
  await expect(sync()).rejects.toThrow('more than half')
  menara.people = office.map((p, i) => ({ ...p, deleted: i > 8 }))
  await expect(sync()).rejects.toThrow('more than half')
  expect(await sys.db.pegawai.count({ where: { deleted: false } })).toBe(20)
  menara.people = office.slice(0, 10)
  expect((await sync()).total).toBe(10)
})

test('paging that never ends is stopped', async () => {
  menara.endless = true
  await expect(sync()).rejects.toThrow('does not end')
  expect(menara.requests).toBe(50)
})

test('a new number ends a code that went to the old one', async () => {
  await sync()
  await sys.person('ani')
  const later = new Date(Date.now() + 60_000)
  const code = (menaraId: string) => sys.db.linkCode.create({ data: { userId: 'ani', menaraId, codeHash: 'x', expiresAt: later } })
  const [ani, budi] = [await code(ID.ani), await code(ID.budi)]
  menara.people = [person('ani', { nomorHp: '081100000009' }), person('budi'), person('citra')]
  await sync()
  const open = await sys.db.linkCode.findMany({ where: { expiresAt: { gt: new Date() } } })
  expect(open.map((c) => c.id)).toEqual([budi.id])
  expect(open.map((c) => c.id)).not.toContain(ani.id)
})

test('two people with the same NIP or number do not stop the sync', async () => {
  menara.people = [person('ani', { nip: '199001012015012001' }), person('budi', { nip: '199001012015012001' })]
  expect((await sync()).total).toBe(2)
})

test('accounts that never linked are removed after 7 days, linked ones stay', async () => {
  await sync()
  await sys.person('ani', ID.ani)
  await sys.person('lama')
  await sys.person('baru')
  await sys.db.user.updateMany({ where: { id: { in: ['ani', 'lama'] } }, data: { createdAt: new Date(Date.now() - 8 * 86_400_000) } })
  // Removing the account would also forget how many codes it asked for today.
  await sys.person('meminta')
  await sys.db.user.update({ where: { id: 'meminta' }, data: { createdAt: new Date(Date.now() - 8 * 86_400_000) } })
  await sys.db.linkCode.create({ data: { userId: 'meminta' } })
  await sync()
  expect((await sys.db.user.findMany()).map((u) => u.id).sort()).toEqual(['ani', 'baru', 'meminta'])
})

test('two syncs at the same time wait for each other', async () => {
  expect(await Promise.all([sync(), sync()])).toHaveLength(2)
  expect(await sys.db.pegawai.count()).toBe(3)
})
