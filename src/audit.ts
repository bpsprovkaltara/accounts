import type { Db, Tx } from './db'

export type AuditAction =
  | 'code_sent'
  | 'code_not_sent'
  | 'code_guessed'
  | 'linked'
  | 'notice_not_sent'
  | 'access_ended'
  | 'admin_login'
  | 'admin_added'
  | 'admin_removed'
  | 'link_reset'
  | 'app_saved'
  | 'app_secret'
  | 'app_on'
  | 'app_off'

type Entry = { actorId?: string | null; menaraId?: string | null; detail?: string }

/** Never put a code, phone number or full email in `detail`. */
export const audit = (db: Db | Tx, action: AuditAction, entry: Entry) =>
  db.auditLog.create({ data: { action, ...entry } })
