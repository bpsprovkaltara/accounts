import { notFound, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { addAdmin, adminId, recentAudit, removeAdmin, resetLink, searchPegawai } from '@/admin'
import { syncIsFresh } from '@/menara-sync'
import { linkState } from '@/pegawai'
import { server } from '@/server'
import { currentUser } from '@/session'

// Every function the browser can call. Each one finds out itself who is asking, and returns only what its page shows.

export const homePage = createServerFn().handler(async () => {
  const user = await currentUser()
  if (!user) throw redirect({ to: '/masuk' })
  const { db } = server()
  const { state, menaraId } = await linkState(db, user.id)
  if (state !== 'allowed') throw redirect({ to: '/nip' })
  const pegawai = await db.pegawai.findUniqueOrThrow({ where: { menaraId } })
  return { nama: pegawai.namaLengkap, email: user.email, admin: !!(await adminId(db, user.id)) }
})

export const nipPage = createServerFn().handler(async () => {
  const user = await currentUser()
  return user && { email: user.email, state: (await linkState(server().db, user.id)).state }
})

const time = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' })

export const adminPage = createServerFn().handler(async () => {
  const user = await currentUser()
  const { db } = server()
  const me = user && (await adminId(db, user.id))
  if (!me) throw notFound()
  const [log, fresh] = await Promise.all([recentAudit(db, user.id), syncIsFresh(db)])
  // Written out here, because a browser may write the same time differently.
  return { me, fresh, log: log.map((entry) => ({ ...entry, at: time.format(entry.at) })) }
})

// Each function in admin.ts checks again that this person is an admin.
const userId = async () => (await currentUser())?.id ?? ''

export const search = createServerFn({ method: 'POST' })
  .validator(z.string())
  .handler(async ({ data }) => searchPegawai(server().db, await userId(), data))

const CHANGES = { reset: resetLink, tambah: addAdmin, hapus: removeAdmin }
export type Change = keyof typeof CHANGES

export const change = createServerFn({ method: 'POST' })
  .validator(z.object({ what: z.enum(['reset', 'tambah', 'hapus']), menaraId: z.string() }))
  .handler(async ({ data }) => CHANGES[data.what](server().db, await userId(), data.menaraId))
