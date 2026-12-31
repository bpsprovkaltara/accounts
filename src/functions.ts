import { notFound, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  addAdmin, addApp, adminId, type AuditFilter, brokenApps, changeApp, listApps, overview, recentAudit, removeAdmin, renewSecret, resetLink,
  searchPegawai, switchApp,
} from '@/admin'
import { connectedApps } from '@/apps'
import { endSessions, myLogins } from '@/logins'
import { syncIsFresh } from '@/menara-sync'
import type { Db } from '@/db'
import { linkState } from '@/pegawai'
import { server } from '@/server'
import { currentUser } from '@/session'

// Every function the browser can call. Each one finds out itself who is asking, and returns only what its page shows.

export const homePage = createServerFn().handler(async () => {
  const user = await currentUser()
  if (!user) return null // the public page, the same for everyone
  const { db } = server()
  const { state, menaraId } = await linkState(db, user.id)
  if (state !== 'allowed') throw redirect({ to: '/nip' })
  const [{ namaLengkap }, admin, apps] = await Promise.all([
    db.pegawai.findUniqueOrThrow({ where: { menaraId } }),
    adminId(db, user.id),
    connectedApps(db),
  ])
  return { me: { nama: namaLengkap, email: user.email, admin: !!admin }, apps }
})

export const nipPage = createServerFn().handler(async () => {
  const user = await currentUser()
  return user && { email: user.email, state: (await linkState(server().db, user.id)).state }
})

const time = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' })

/** For anyone else a page for admins does not exist. */
async function adminOnly() {
  const user = await currentUser()
  const { db } = server()
  const menaraId = user && (await adminId(db, user.id))
  if (!menaraId) throw notFound()
  const { namaLengkap } = await db.pegawai.findUniqueOrThrow({ where: { menaraId } })
  return { db, userId: user.id, menaraId, me: { nama: namaLengkap, email: user.email, admin: true } }
}

export const adminPage = createServerFn().handler(async () => {
  const { db, userId: id, menaraId, me } = await adminOnly()
  const [fresh, { syncedAt, ...counts }] = await Promise.all([syncIsFresh(db), overview(db, id)])
  return { me, menaraId, fresh, counts: { ...counts, syncedAt: syncedAt && time.format(syncedAt) } }
})

// Times are written out here, because a browser may write the same time differently.
const written = <T extends { at: Date }>(rows: T[]) => rows.map((row) => ({ ...row, at: time.format(row.at) }))
async function readEvents(db: Db, id: string, filter?: AuditFilter) {
  const { log, more } = await recentAudit(db, id, filter)
  return { log: written(log), more }
}

export const eventsPage = createServerFn().handler(async () => {
  const { db, userId: id, me } = await adminOnly()
  return { me, ...(await readEvents(db, id)) }
})

/** What this person's own page shows. */
export const loginsPage = createServerFn().handler(async () => {
  const user = await currentUser()
  if (!user) throw redirect({ to: '/' })
  const { db } = server()
  const { state, menaraId } = await linkState(db, user.id)
  if (state !== 'allowed') throw redirect({ to: '/nip' })
  const [{ namaLengkap }, admin, logins] = await Promise.all([
    db.pegawai.findUniqueOrThrow({ where: { menaraId } }),
    adminId(db, user.id),
    myLogins(db, user.id),
  ])
  return { me: { nama: namaLengkap, email: user.email, admin: !!admin }, logins: written(logins) }
})

/** Only ever for the person who asks. */
export const leaveEverywhere = createServerFn({ method: 'POST' }).handler(async () => endSessions(server().db, await userId()))

export const appsPage = createServerFn().handler(async () => {
  const { db, userId: id, me } = await adminOnly()
  return { me, apps: await listApps(db, id), publicUrl: server().config.PUBLIC_URL }
})

// Each function in admin.ts checks again that this person is an admin.
const userId = async () => (await currentUser())?.id ?? ''

export const search = createServerFn({ method: 'POST' })
  .validator(z.string())
  .handler(async ({ data }) => searchPegawai(server().db, await userId(), data))

export const events = createServerFn({ method: 'POST' })
  .validator(z.object({ text: z.string().max(100), action: z.string().max(40), before: z.string().regex(/^\d{1,18}$/).optional() }))
  .handler(async ({ data }) => readEvents(server().db, await userId(), data))

const CHANGES = { reset: ({ db }: { db: Db }, ...who: [string, string]) => resetLink(db, ...who), tambah: addAdmin, hapus: removeAdmin }
export type Change = keyof typeof CHANGES

export const change = createServerFn({ method: 'POST' })
  .validator(z.object({ what: z.enum(['reset', 'tambah', 'hapus']), menaraId: z.string() }))
  .handler(async ({ data }) => CHANGES[data.what](server(), await userId(), data.menaraId))

const clientId = z.string().regex(/^[a-z0-9][a-z0-9-]{1,39}$/)

export const saveApp = createServerFn({ method: 'POST' })
  .validator(z.object({ add: z.boolean(), clientId, name: z.string().trim().min(1).max(60), callback: z.string().max(500), text: z.string().max(80), hidden: z.boolean(), logo: z.string().max(200_000).nullish() }))
  .handler(async ({ data: { add, ...form } }) => {
    const deps = server()
    return (add ? addApp : changeApp)(deps, await userId(), deps.config.PUBLIC_URL, form)
  })

export const newSecret = createServerFn({ method: 'POST' })
  .validator(clientId)
  .handler(async ({ data }) => renewSecret(server(), await userId(), data))

export const turnApp = createServerFn({ method: 'POST' })
  .validator(z.object({ clientId, on: z.boolean() }))
  .handler(async ({ data }) => switchApp(server(), await userId(), data.clientId, data.on))

/** Asked by the page after it opened, because a dead app answers slowly. */
export const checkApps = createServerFn({ method: 'POST' }).handler(async () => brokenApps(server().db, await userId()))
