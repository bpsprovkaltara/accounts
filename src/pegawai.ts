import { createHmac, randomInt } from 'node:crypto'
import { audit } from './audit'
import { type Db, lock } from './db'
import type { SendWhatsApp } from './whatsapp'

const MAX_ATTEMPTS = 5
const CODE_MINUTES = 5
const CODES_PER_HOUR = 3
// One office shares one address, and everyone links in the same week.
const REQUESTS_PER_ADDRESS_PER_HOUR = 60
export const ALLOWED_STATUS = ['AKTIF', 'CUTI']

const allowed = { deleted: false, status: { in: ALLOWED_STATUS } }
const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000)

export type LinkState = 'unlinked' | 'refused' | 'allowed'

export async function linkState(db: Db, userId: string): Promise<{ state: LinkState; menaraId?: string }> {
  const link = await db.pegawaiLink.findUnique({ where: { userId }, include: { pegawai: true } })
  if (!link) return { state: 'unlinked' }
  const { deleted, status } = link.pegawai
  return { state: !deleted && ALLOWED_STATUS.includes(status) ? 'allowed' : 'refused', menaraId: link.menaraId }
}

/** The one question every barrier asks: which pegawai is this account, and may they log in now? */
export async function allowedPegawai(db: Db, userId: string): Promise<string | null> {
  const { state, menaraId } = await linkState(db, userId)
  return state === 'allowed' ? menaraId! : null
}

/** "budi@gmail.com" becomes "bu***@gmail.com". */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@')
  return `${email.slice(0, Math.min(2, at - 1))}***${email.slice(at)}`
}

export type LinkDeps = { db: Db; secret: string; sendWhatsApp: SendWhatsApp }
type Requester = { id: string; email: string; ip?: string | null }

const hashCode = (secret: string, requestId: string, code: string) =>
  createHmac('sha256', secret).update(`link-code:${requestId}:${code}`).digest('hex')

/**
 * Counts the request and answers at once. Looking up the NIP and sending happen afterwards, so neither
 * the answer nor its speed tells whether the NIP exists.
 */
export async function requestCode(deps: LinkDeps, user: Requester, nip: string): Promise<'ok' | 'limit' | 'linked'> {
  const { db } = deps
  const request = await db.$transaction(async (tx) => {
    await lock(tx, 'link_code')
    if (await tx.pegawaiLink.count({ where: { userId: user.id } })) return 'linked' as const
    const recent = { createdAt: { gt: hourAgo() } }
    if ((await tx.linkCode.count({ where: { userId: user.id, ...recent } })) >= CODES_PER_HOUR) return 'limit' as const
    if (user.ip && (await tx.linkCode.count({ where: { ip: user.ip, ...recent } })) >= REQUESTS_PER_ADDRESS_PER_HOUR)
      return 'limit' as const
    // Only the newest code counts, so asking again does not add guesses to an old one.
    await tx.linkCode.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date() } })
    return tx.linkCode.create({ data: { userId: user.id, ip: user.ip } })
  })
  if (typeof request === 'string') return request
  void deliverCode(deps, user, nip, request.id).catch((error) =>
    console.error('[link] sending a code failed:', error instanceof Error ? error.name : 'unknown'),
  )
  return 'ok'
}

async function deliverCode({ db, secret, sendWhatsApp }: LinkDeps, user: Requester, nip: string, requestId: string) {
  const code = String(randomInt(1_000_000)).padStart(6, '0')
  const target = await db.$transaction(async (tx) => {
    await lock(tx, 'link_code')
    const found = await tx.pegawai.findMany({ where: { nip, ...allowed }, include: { link: true } })
    const pegawai = found[0]
    if (!pegawai) return null
    const refuse = async (detail: string) => {
      await audit(tx, 'code_not_sent', { menaraId: pegawai.menaraId, detail })
      return null
    }
    if (found.length > 1) return refuse('nip_shared')
    if (pegawai.link) return refuse('already_linked')
    if (!pegawai.nomorHp) return refuse('no_number')
    // Whoever holds a shared phone could link as the other person.
    if ((await tx.pegawai.count({ where: { nomorHp: pegawai.nomorHp, deleted: false } })) > 1) return refuse('number_shared')
    const sent = await tx.linkCode.count({ where: { menaraId: pegawai.menaraId, createdAt: { gt: hourAgo() } } })
    if (sent >= CODES_PER_HOUR) return refuse('limit')
    // Not when a newer request already took its place.
    const { count } = await tx.linkCode.updateMany({
      where: { id: requestId, expiresAt: null },
      data: {
        menaraId: pegawai.menaraId,
        codeHash: hashCode(secret, requestId, code),
        expiresAt: new Date(Date.now() + CODE_MINUTES * 60 * 1000),
      },
    })
    return count ? { menaraId: pegawai.menaraId, nomorHp: pegawai.nomorHp } : null
  })
  if (!target) return
  const failure = await sendWhatsApp({
    nomorHp: target.nomorHp,
    key: `accounts:link:${requestId}:code`,
    message:
      `Kode Anda: *${code}*\n` +
      `Berlaku ${CODE_MINUTES} menit, untuk menghubungkan akun Google ${maskEmail(user.email)} dengan data pegawai Anda.\n\n` +
      'Jangan berikan kode ini kepada siapa pun. Jika bukan Anda yang meminta, abaikan pesan ini.',
  })
  await audit(db, failure ? 'code_not_sent' : 'code_sent', {
    menaraId: target.menaraId,
    detail: failure ?? maskEmail(user.email),
  })
}

/** Links the account when the code is right. The unique columns decide when two people race. */
export async function finishLink({ db, secret, sendWhatsApp }: LinkDeps, user: Requester, code: string): Promise<boolean> {
  const linked = await db.$transaction(async (tx) => {
    // Counting the try and reading the hash is one step, so parallel guesses cannot share a try.
    const [request] = await tx.$queryRaw<{ id: string; menara_id: string; code_hash: string }[]>`
      UPDATE link_code SET attempts = attempts + 1
      WHERE id = (SELECT id FROM link_code WHERE user_id = ${user.id} ORDER BY created_at DESC, expires_at DESC LIMIT 1)
        AND code_hash IS NOT NULL AND used_at IS NULL AND attempts < ${MAX_ATTEMPTS} AND expires_at > now()
      RETURNING id, menara_id, code_hash`
    if (!request || request.code_hash !== hashCode(secret, request.id, code)) return null
    await tx.linkCode.update({ where: { id: request.id }, data: { usedAt: new Date() } })
    const pegawai = await tx.pegawai.findFirst({ where: { menaraId: request.menara_id, ...allowed } })
    if (!pegawai) return null
    const { count } = await tx.pegawaiLink.createMany({
      data: { userId: user.id, menaraId: pegawai.menaraId },
      skipDuplicates: true,
    })
    if (!count) return null
    await audit(tx, 'linked', { actorId: pegawai.menaraId, menaraId: pegawai.menaraId, detail: maskEmail(user.email) })
    return pegawai
  })
  if (!linked) return false
  if (linked.nomorHp)
    void sendWhatsApp({
      nomorHp: linked.nomorHp,
      key: `accounts:link:${user.id}:linked`,
      message:
        `Akun Google ${maskEmail(user.email)} sekarang terhubung dengan data pegawai Anda.\n` +
        'Jika bukan Anda yang melakukannya, segera hubungi tim Kepegawaian.',
    })
  return true
}
