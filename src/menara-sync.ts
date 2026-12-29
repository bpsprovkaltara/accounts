import { z } from 'zod'
import { audit } from './audit'
import type { Config } from './config'
import { type Db, lock } from './db'
import { ALLOWED_STATUS } from './pegawai'

const NEVER_LINKED_DAYS = 7

// Only the fields the login needs. Menara may add others at any time.
const pegawaiSchema = z.object({
  id: z.uuid(),
  nip: z.string().regex(/^\d{18}$/),
  namaLengkap: z.string().min(1),
  nomorHp: z.string().nullish(),
  status: z.string().min(1),
  deleted: z.boolean(),
})
const pageSchema = z.object({
  data: z.array(pegawaiSchema),
  snapshotCursor: z.string(),
  nextAfterId: z.string().nullable(),
  total: z.number().int(),
  hasMore: z.boolean(),
})
type MenaraPegawai = z.infer<typeof pegawaiSchema>
type MenaraConfig = Pick<Config, 'MENARA_BASE_URL' | 'MENARA_API_KEY'>

/** Digits starting with 62, or null when it is not an Indonesian mobile number. */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '').replace(/^0/, '62')
  return /^628\d{7,11}$/.test(digits) ? digits : null
}

async function fetchSnapshot({ MENARA_BASE_URL, MENARA_API_KEY }: MenaraConfig): Promise<MenaraPegawai[]> {
  const all: MenaraPegawai[] = []
  let query = 'afterId='
  for (;;) {
    const response = await fetch(`${MENARA_BASE_URL}/api/sync/v1/pegawai/snapshot?limit=1000&${query}`, {
      headers: { authorization: `Bearer ${MENARA_API_KEY}` },
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error(`Menara answered ${response.status}`)
    const page = pageSchema.safeParse(await response.json())
    // Names the fields only: the values are personal data.
    if (!page.success) throw new Error(`Menara answer is not valid: ${page.error.issues[0]?.path.join('.')}`)
    all.push(...page.data.data)
    if (!page.data.hasMore) {
      if (!all.length || new Set(all.map((p) => p.id)).size !== page.data.total) throw new Error('Menara snapshot is empty or incomplete')
      return all
    }
    if (!page.data.nextAfterId) throw new Error('Menara snapshot has no next page')
    query = new URLSearchParams({ afterId: page.data.nextAfterId, snapshotCursor: page.data.snapshotCursor }).toString()
  }
}

/**
 * Loads everyone every time: with a few hundred people that is one small request, and it needs no cursor.
 * Whoever is missing was deleted in Menara. The lock covers the request too, so an older answer cannot
 * overwrite a newer one.
 */
export async function syncMenara(db: Db, config: MenaraConfig): Promise<{ total: number; ended: number }> {
  return db.$transaction(
    async (tx) => {
      await lock(tx, 'menara_sync')
      const snapshot = await fetchSnapshot(config)
      const now = new Date()
      const refused = { OR: [{ deleted: true }, { status: { notIn: ALLOWED_STATUS } }] }
      const wereAllowed = await tx.pegawaiLink.findMany({ where: { pegawai: { NOT: refused } }, select: { menaraId: true } })

      for (const { id, nip, namaLengkap, nomorHp, status, deleted } of snapshot) {
        const data = {
          nip,
          namaLengkap,
          status,
          deleted,
          syncedAt: now,
          // Absent keeps our value, null clears it (Menara docs/sync-api.md).
          nomorHp: nomorHp ? normalizePhone(nomorHp) : nomorHp,
        }
        await tx.pegawai.upsert({ where: { menaraId: id }, create: { menaraId: id, ...data }, update: data })
      }
      await tx.pegawai.updateMany({
        where: { menaraId: { notIn: snapshot.map((p) => p.id) }, deleted: false },
        data: { deleted: true, syncedAt: now },
      })

      const ended = await tx.pegawaiLink.findMany({
        where: { menaraId: { in: wereAllowed.map((l) => l.menaraId) }, pegawai: refused },
        include: { pegawai: true },
      })
      for (const { menaraId, pegawai } of ended)
        await audit(tx, 'access_ended', { menaraId, detail: pegawai.deleted ? 'deleted' : pegawai.status })
      await tx.session.deleteMany({ where: { user: { link: { pegawai: refused } } } })

      const oldest = new Date(now.getTime() - NEVER_LINKED_DAYS * 24 * 60 * 60 * 1000)
      await tx.user.deleteMany({ where: { link: null, createdAt: { lt: oldest } } })
      for (const expired of [tx.session, tx.verification, tx.oauthAccessToken] as { deleteMany(args: object): Promise<unknown> }[])
        await expired.deleteMany({ where: { expiresAt: { lt: now } } })

      await tx.syncState.upsert({ where: { id: 1 }, create: { lastSuccessAt: now }, update: { lastSuccessAt: now } })
      return { total: snapshot.length, ended: ended.length }
    },
    { maxWait: 60_000, timeout: 60_000 },
  )
}

/** False when Menara has not been read for 30 minutes, so status changes arrive late. */
export async function syncIsFresh(db: Db): Promise<boolean> {
  const state = await db.syncState.findUnique({ where: { id: 1 } })
  return !!state && Date.now() - state.lastSuccessAt.getTime() < 30 * 60 * 1000
}
