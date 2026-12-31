import type { Prisma } from '@/generated/prisma/client'
import { addresses, callbackAddress, createSecret, loginPage, logoAddress, logoType, newApp } from './apps'
import { audit } from './audit'
import { type Db, lock } from './db'
import { ALLOWED_STATUS, allowedPegawai, type LinkDeps, sendLater } from './pegawai'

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

type Deps = Pick<LinkDeps, 'db' | 'sendWhatsApp'>
type News = { id: bigint; actorId: string; text: (actor: string) => string; also?: string }

/** Tells every admin, also the one who did it: that may have been somebody else with their account. */
const tellAdmins = (deps: Deps, news: News | null) => news && sendLater('admin notice', deliverNews(deps, news))

async function deliverNews({ db, sendWhatsApp }: Deps, { id, actorId, text, also }: News) {
  const [actor, admins] = await Promise.all([
    db.pegawai.findUnique({ where: { menaraId: actorId } }),
    db.pegawai.findMany({
      where: { deleted: false, status: { in: ALLOWED_STATUS }, OR: [{ admin: { isNot: null } }, { menaraId: also ?? '' }] },
    }),
  ])
  const message = `${text(actor?.namaLengkap ?? 'Seseorang')}\n\nJika ini tidak wajar, segera periksa halaman Kejadian di Accounts.`
  await Promise.all(
    admins.map(async ({ menaraId, nomorHp }) => {
      const failure = nomorHp ? await sendWhatsApp({ nomorHp, key: `accounts:admin:${id}:${menaraId}`, message }) : 'no_number'
      if (failure) await audit(db, 'notice_not_sent', { menaraId, detail: failure })
    }),
  )
}

/** How far the office is, and who cannot link until Menara is corrected. The reasons are those of `deliverCode`. */
export async function overview(db: Db, userId: string) {
  await requireAdmin(db, userId)
  const [all, sync] = await Promise.all([
    db.pegawai.findMany({ where: { deleted: false }, include: { link: true }, orderBy: { namaLengkap: 'asc' } }),
    db.syncState.findUnique({ where: { id: 1 } }),
  ])
  const count = (values: (string | null)[]) => {
    const counts = new Map<string | null, number>()
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
    return counts
  }
  const people = all.filter((p) => ALLOWED_STATUS.includes(p.status))
  const nips = count(people.map((p) => p.nip))
  const numbers = count(all.map((p) => p.nomorHp))
  const reason = ({ nip, nomorHp }: (typeof all)[number]) =>
    !/^\d{18}$/.test(nip) ? 'nip_wrong'
    : nips.get(nip)! > 1 ? 'nip_shared'
    : !nomorHp ? 'no_number'
    : numbers.get(nomorHp)! > 1 ? 'number_shared'
    : null
  return {
    total: people.length,
    linked: people.filter((p) => p.link).length,
    blocked: people.flatMap((p) => {
      const why = p.link ? null : reason(p)
      return why ? [{ menaraId: p.menaraId, nama: p.namaLengkap, why }] : []
    }),
    syncedAt: sync?.lastSuccessAt ?? null,
  }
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

const PAGE = 50
export type AuditFilter = { text?: string; action?: string; before?: string }

/** The newest events first. `text` is part of a name, an app or a detail; `before` is the ID of the last one shown. */
export async function recentAudit(db: Db, userId: string, { text = '', action, before }: AuditFilter = {}) {
  await requireAdmin(db, userId)
  const contains = { contains: text.trim(), mode: 'insensitive' as const }
  const where: Prisma.AuditLogWhereInput = { action: action || undefined, id: before ? { lt: BigInt(before) } : undefined }
  if (contains.contains) {
    const named = (await db.pegawai.findMany({ where: { namaLengkap: contains }, select: { menaraId: true } })).map((p) => p.menaraId)
    where.OR = [{ detail: contains }, { menaraId: { in: named } }, { actorId: { in: named } }]
  }
  const rows = await db.auditLog.findMany({ where, orderBy: { id: 'desc' }, take: PAGE + 1 })
  const more = rows.length > PAGE
  const ids = rows.flatMap((r) => [r.actorId, r.menaraId]).filter((id) => id !== null)
  const people = await db.pegawai.findMany({ where: { menaraId: { in: ids } }, select: { menaraId: true, namaLengkap: true } })
  const names = new Map(people.map((p) => [p.menaraId, p.namaLengkap]))
  const name = (id: string | null) => (id ? (names.get(id) ?? id) : null)
  const log = rows.slice(0, PAGE)
    .map((r) => ({ id: String(r.id), at: r.at, action: r.action, detail: r.detail, oleh: name(r.actorId), tentang: name(r.menaraId) }))
  return { log, more }
}

/** Forgets the Google account: its link, sessions and tokens go with it. The person can link again with a code. */
export async function resetLink(db: Db, userId: string, menaraId: string): Promise<void> {
  const actorId = await requireAdmin(db, userId)
  await db.$transaction(async (tx) => {
    const { count } = await tx.user.deleteMany({ where: { link: { menaraId } } })
    if (count) await audit(tx, 'link_reset', { actorId, menaraId })
  })
}

export async function addAdmin(deps: Deps, userId: string, menaraId: string): Promise<void> {
  const actorId = await requireAdmin(deps.db, userId)
  const news = await deps.db.$transaction(async (tx) => {
    const target = await tx.pegawai.findFirst({ where: { menaraId, deleted: false, status: { in: ALLOWED_STATUS } } })
    if (!target) return null
    const { count } = await tx.admin.createMany({ data: { menaraId }, skipDuplicates: true })
    if (!count) return null
    const { id } = await audit(tx, 'admin_added', { actorId, menaraId })
    return { id, actorId, text: (actor: string) => `${actor} menjadikan ${target.namaLengkap} admin Accounts.` }
  })
  tellAdmins(deps, news)
}

/** Nobody can remove themselves, so there is always one admin left. */
export async function removeAdmin(deps: Deps, userId: string, menaraId: string): Promise<void> {
  const actorId = await requireAdmin(deps.db, userId)
  if (actorId === menaraId) return
  const news = await deps.db.$transaction(async (tx) => {
    // Two admins removing each other at the same moment would leave none.
    await lock(tx, 'admins')
    if (!(await tx.admin.count({ where: { menaraId: actorId } }))) throw new Error('Not an admin')
    const target = await tx.admin.findUnique({ where: { menaraId }, include: { pegawai: true } })
    if (!target) return null
    await tx.admin.delete({ where: { menaraId } })
    const { id } = await audit(tx, 'admin_removed', { actorId, menaraId })
    return { id, actorId, also: menaraId, text: (actor: string) => `${actor} menghapus ${target.pegawai.namaLengkap} dari admin Accounts.` }
  })
  tellAdmins(deps, news)
}

/** Every app, also those that are off or hidden. Never the hash of a secret. */
export async function listApps(db: Db, userId: string) {
  await requireAdmin(db, userId)
  const rows = await db.oauthClient.findMany({
    select: { clientId: true, name: true, redirectUris: true, disabled: true, detail: { select: { description: true, hidden: true, logoAt: true } } },
    orderBy: { name: 'asc' },
  })
  return rows.map(({ clientId, name, redirectUris, disabled, detail }) => ({
    clientId,
    name: name ?? clientId,
    callback: redirectUris[0] ?? '',
    on: !disabled,
    hidden: !!detail?.hidden,
    text: detail?.description ?? '',
    logo: logoAddress(clientId, detail?.logoAt),
  }))
}

/** The apps whose login page does not open, with the status it answers; 0 means no answer. */
export async function brokenApps(db: Db, userId: string): Promise<Record<string, number>> {
  await requireAdmin(db, userId)
  const rows = await db.oauthClient.findMany({ where: { disabled: false }, select: { clientId: true, redirectUris: true } })
  const found = await Promise.all(
    rows.map(async ({ clientId, redirectUris }) => {
      // This cannot look around inside our network: an address is https (`callbackAddress`), so nothing is sent to a
      // server without a valid certificate for that name; the path is fixed, and only the status is shown, to an admin.
      // A redirect is a good answer: the login page asks Accounts first.
      const status = await fetch(loginPage(redirectUris) ?? '', { redirect: 'manual', signal: AbortSignal.timeout(8_000) })
        .then(async (response) => {
          await response.body?.cancel()
          return response.status
        })
        .catch(() => 0)
      return [clientId, status] as const
    }),
  )
  return Object.fromEntries(found.filter(([, status]) => status < 200 || status >= 400))
}

/** `logo` is a picture in base64; null removes it, and without it the logo stays. */
export type AppForm = { clientId: string; name: string; callback: string; text: string; hidden: boolean; logo?: string | null }
/** What is wrong with the form, or the secret of a new app. */
type Saved = { problem?: 'address' | 'used' | 'logo'; secret?: string }

function readForm(publicUrl: string, { callback, text, hidden, logo }: AppForm) {
  const address = callbackAddress(publicUrl, callback)
  if (!address) return { problem: 'address' as const }
  const bytes = logo ? Buffer.from(logo, 'base64') : null
  if (bytes && !logoType(bytes)) return { problem: 'logo' as const }
  const picture = logo === undefined ? {} : { logo: bytes, logoAt: bytes && new Date() }
  return { address, detail: { description: text.trim() || null, hidden, ...picture } }
}

/** Returns the secret, once. An ID that exists is refused: replacing it would stop the logins of that app. */
export async function addApp(deps: Deps, userId: string, publicUrl: string, form: AppForm): Promise<Saved> {
  const actorId = await requireAdmin(deps.db, userId)
  const { problem, address, detail } = readForm(publicUrl, form)
  if (problem) return { problem }
  const { clientId, name } = form
  const { secret, clientSecret } = createSecret()
  const news = await deps.db.$transaction(async (tx) => {
    const data = newApp({ clientId, name, redirectUris: [address] }, clientSecret)
    const { count } = await tx.oauthClient.createMany({ data, skipDuplicates: true })
    if (!count) return null
    await tx.appDetail.create({ data: { clientId, ...detail } })
    const { id } = await audit(tx, 'app_saved', { actorId, detail: `${clientId}: ${address}` })
    return { id, actorId, text: (actor: string) => `${actor} mendaftarkan aplikasi ${name} di Accounts, dengan alamat ${address}` }
  })
  if (!news) return { problem: 'used' }
  tellAdmins(deps, news)
  return { secret }
}

/** Changes everything but the ID; the secret stays. */
export async function changeApp(deps: Deps, userId: string, publicUrl: string, form: AppForm): Promise<Saved> {
  const actorId = await requireAdmin(deps.db, userId)
  const { problem, address, detail } = readForm(publicUrl, form)
  if (problem) return { problem }
  const { clientId, name } = form
  const news = await deps.db.$transaction(async (tx) => {
    const before = await tx.oauthClient.findUniqueOrThrow({ where: { clientId } })
    await tx.oauthClient.update({ where: { clientId }, data: { name, ...addresses([address]), updatedAt: new Date() } })
    await tx.appDetail.upsert({ where: { clientId }, create: { clientId, ...detail }, update: detail })
    const { id } = await audit(tx, 'app_saved', { actorId, detail: `${clientId}: ${address}` })
    // Only the address decides where logins go.
    if (before.redirectUris[0] === address) return null
    return { id, actorId, text: (actor: string) => `${actor} mengubah alamat aplikasi ${name} di Accounts menjadi ${address}` }
  })
  tellAdmins(deps, news)
  return {}
}

/** Returns the new secret, once. The old one stops at once. */
export async function renewSecret(deps: Deps, userId: string, clientId: string) {
  const actorId = await requireAdmin(deps.db, userId)
  const { secret, clientSecret } = createSecret()
  const news = await deps.db.$transaction(async (tx) => {
    const { name } = await tx.oauthClient.update({ where: { clientId }, data: { clientSecret, updatedAt: new Date() } })
    const { id } = await audit(tx, 'app_secret', { actorId, detail: clientId })
    return { id, actorId, text: (actor: string) => `${actor} membuat secret baru untuk ${name}. Login ke ${name} terputus sampai secret baru dipasang.` }
  })
  tellAdmins(deps, news)
  return { secret }
}

/** An app that is off gets no new logins and is not on the home page. */
export async function switchApp(deps: Deps, userId: string, clientId: string, on: boolean): Promise<void> {
  const actorId = await requireAdmin(deps.db, userId)
  const news = await deps.db.$transaction(async (tx) => {
    const [app] = await tx.oauthClient.updateManyAndReturn({ where: { clientId, disabled: on }, data: { disabled: !on, updatedAt: new Date() } })
    if (!app) return null
    const { id } = await audit(tx, on ? 'app_on' : 'app_off', { actorId, detail: clientId })
    return on ? null : { id, actorId, text: (actor: string) => `${actor} mematikan login ke ${app.name}.` }
  })
  tellAdmins(deps, news)
}
