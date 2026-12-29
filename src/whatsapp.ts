import type { Config } from './config'

export type WhatsAppMessage = { nomorHp: string; key: string; message: string }
/** Resolves to a short reason when the message was not accepted. Never throws. */
export type SendWhatsApp = (message: WhatsAppMessage) => Promise<string | null>

export const createSendWhatsApp =
  (config: Pick<Config, 'NEW_REMINDER_BASE_URL' | 'NEW_REMINDER_API_KEY'>): SendWhatsApp =>
  async ({ nomorHp, key, message }) => {
    try {
      const response = await fetch(`${config.NEW_REMINDER_BASE_URL}/api/v1/notifications`, {
        method: 'POST',
        headers: { authorization: `Bearer ${config.NEW_REMINDER_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          recipient: { phone: nomorHp },
          message,
          priority: 'urgent',
          idempotencyKey: key,
          // New Reminder then keeps no copy of the code its admins could read.
          sensitive: true,
        }),
        // Less than a stop waits (main.ts), so a failure still reaches the audit log.
        signal: AbortSignal.timeout(6_000),
      })
      if (response.ok) return null
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null
      // Only a plain error name, so nothing from the message can reach the audit log.
      const reason = typeof body?.error === 'string' && /^[a-z_]{1,40}$/.test(body.error) ? body.error : 'refused'
      return `${response.status} ${reason}`
    } catch {
      return 'new_reminder_unreachable'
    }
  }
