import { addresses, callbackAddress, createSecret, newApp } from './apps'
import { audit } from './audit'
import { type Db, lock } from './db'
import { ALLOWED_STATUS, allowedPegawai } from './pegawai'

/** The Menara ID of this admin, or null. Asked again for every page and every action. */
export async function adminId(db: Db, userId: string): Promise<string | null> {
  const menaraId = await allowedPegawai(db, userId)
  return menaraId && (await db.admin.count({ where: { menaraId } })) ? menaraId : null
}

async function requireAdmin(db: Db, userId: string): Promise<string> {
  const id = await adminId(db, userId)
  if (!id) throw new Error('Not an admin')
  return id
}

export async function searchPegawai(db: Db, userId: string, text: string) {
  await requireAdmin(db, userId)
  const query = text.trim()
  if (query.length < 3) return []
  const rows = await db.pegawai.findMany({
    where: {
      AND: [
        { OR: [{ namaLengkap: { contains: query, mode: 'insensitive' } }, { nip: { startsWith: query } }] },
        // Someone deleted and added again in Menara cannot link until the old link is reset.
        { OR: [{ deleted: false }, { link: { isNot: null } }] },
      ],
    },
    include: { link: { include: { user: { select: { email: true } } } }, admin: true },
    orderBy: { namaLengkap: 'asc' },
    take: 20,
  })
  return rows.map((p) => ({
    menaraId: p.menaraId,
    nama: p.namaLengkap,
    nip: p.nip,
    status: p.deleted ? 'DIHAPUS' : p.status,
    adaNomor: !!p.nomorHp,
    google: p.link?.user.email ?? null,
    admin: !!p.admin,
  }))
}

export async function recentAudit(db: Db, userId: string) {
  await requireAdmin(db, userId)
  const rows = await db.auditLog.findMany({ orderBy: { id: 'desc' }, take: 50 })
  const ids = rows.flatMap((r) => [r.actorId, r.menaraId]).filter((id) => id !== null)
  const people = await db.pegawai.findMany({ where: { menaraId: { in: ids } }, select: { menaraId: true, namaLengkap: true } })
  const names = new Map(people.map((p) => [p.menaraId, p.namaLengkap]))
  const name = (id: string | null) => (id ? (names.get(id) ?? id) : null)
  return rows.map((r) => ({ id: String(r.id), at: r.at, action: r.action, detail: r.detail, oleh: name(r.actorId), tentang: name(r.menaraId) }))
}

/** Forgets the Google account: its link, sessions and tokens go with it. The person can link again with a code. */
export async function resetLink(db: Db, userId: string, menaraId: string): Promise<void> {
  const actorId = await requireAdmin(db, userId)
  await db.$transaction(async (tx) => {
    const { count } = await tx.user.deleteMany({ where: { link: { menaraId } } })
    if (count) await audit(tx, 'link_reset', { actorId, menaraId })
  })
}

export async function addAdmin(db: Db, userId: string, menaraId: string): Promise<void> {
  const actorId = await requireAdmin(db, userId)
  await db.$transaction(async (tx) => {
    const target = await tx.pegawai.findFirst({ where: { menaraId, deleted: false, status: { in: ALLOWED_STATUS } } })
    if (!target) return
    const { count } = await tx.admin.createMany({ data: { menaraId }, skipDuplicates: true })
    if (count) await audit(tx, 'admin_added', { actorId, menaraId })
  })
}

/** Nobody can remove themselves, so there is always one admin left. */
export async function removeAdmin(db: Db, userId: string, menaraId: string): Promise<void> {
  const actorId = await requireAdmin(db, userId)
  if (actorId === menaraId) return
  await db.$transaction(async (tx) => {
    // Two admins removing each other at the same moment would leave none.
    await lock(tx, 'admins')
    if (!(await tx.admin.count({ where: { menaraId: actorId } }))) throw new Error('Not an admin')
    const { count } = await tx.admin.deleteMany({ where: { menaraId } })
    if (count) await audit(tx, 'admin_removed', { actorId, menaraId })
  })
}

/** Every app, also those that are off. Never the hash of a secret. */
export async function listApps(db: Db, userId: string) {
  await requireAdmin(db, userId)
  const rows = await db.oauthClient.findMany({
    select: { clientId: true, name: true, redirectUris: true, disabled: true },
    orderBy: { name: 'asc' },
  })
  return rows.map(({ clientId, name, redirectUris, disabled }) => ({ clientId, name: name ?? clientId, callback: redirectUris[0] ?? '', on: !disabled }))
}

type AppForm = { clientId: string; name: string; callback: string }
/** What is wrong with the form, or the secret of a new app. */
type Saved = { problem?: 'address' | 'used'; secret?: string }

/** Returns the secret, once. An ID that exists is refused: replacing it would stop the logins of that app. */
export async function addApp(db: Db, userId: string, publicUrl: string, { clientId, name, callback }: AppForm): Promise<Saved> {
  const actorId = await requireAdmin(db, userId)
  const address = callbackAddress(publicUrl, callback)
  if (!address) return { problem: 'address' }
  const { secret, clientSecret } = createSecret()
  return db.$transaction(async (tx) => {
    const data = newApp({ clientId, name, redirectUris: [address] }, clientSecret)
    const { count } = await tx.oauthClient.createMany({ data, skipDuplicates: true })
    if (!count) return { problem: 'used' }
    await audit(tx, 'app_saved', { actorId, detail: `${clientId}: ${address}` })
    return { secret }
  })
}

/** Changes the name and the address; the secret stays. */
export async function changeApp(db: Db, userId: string, publicUrl: string, { clientId, name, callback }: AppForm): Promise<Saved> {
  const actorId = await requireAdmin(db, userId)
  const address = callbackAddress(publicUrl, callback)
  if (!address) return { problem: 'address' }
  await db.$transaction(async (tx) => {
    await tx.oauthClient.update({ where: { clientId }, data: { name, ...addresses([address]), updatedAt: new Date() } })
    await audit(tx, 'app_saved', { actorId, detail: `${clientId}: ${address}` })
  })
  return {}
}

/** Returns the new secret, once. The old one stops at once. */
export async function renewSecret(db: Db, userId: string, clientId: string) {
  const actorId = await requireAdmin(db, userId)
  const { secret, clientSecret } = createSecret()
  await db.$transaction(async (tx) => {
    await tx.oauthClient.update({ where: { clientId }, data: { clientSecret, updatedAt: new Date() } })
    await audit(tx, 'app_secret', { actorId, detail: clientId })
  })
  return { secret }
}

/** An app that is off gets no new logins and is not on the home page. */
export async function switchApp(db: Db, userId: string, clientId: string, on: boolean): Promise<void> {
  const actorId = await requireAdmin(db, userId)
  await db.$transaction(async (tx) => {
    const { count } = await tx.oauthClient.updateMany({ where: { clientId, disabled: on }, data: { disabled: !on, updatedAt: new Date() } })
    if (count) await audit(tx, on ? 'app_on' : 'app_off', { actorId, detail: clientId })
  })
}
