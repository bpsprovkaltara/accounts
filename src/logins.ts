import type { Db } from './db'

const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'], [/OPR\//, 'Opera'], [/SamsungBrowser\//, 'Samsung Internet'],
  [/(Firefox|FxiOS)\//, 'Firefox'], [/(Chrome|CriOS)\//, 'Chrome'], [/Safari\//, 'Safari'],
]
const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'], [/iPhone|iPad/, 'iPhone atau iPad'], [/Windows/, 'Windows'], [/Mac OS X/, 'Mac'], [/CrOS/, 'Chromebook'], [/Linux/, 'Linux'],
]

/** "Chrome di Windows". Most browsers also claim to be another one, so the order above matters. */
export function deviceName(userAgent: string | null): string {
  const find = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1]
  const browser = find(BROWSERS)
  const system = find(SYSTEMS)
  return browser && system ? `${browser} di ${system}` : (browser ?? system ?? 'Perangkat tidak dikenal')
}

/** The newest logins of this person. */
export async function myLogins(db: Db, userId: string) {
  const rows = await db.loginLog.findMany({ where: { userId }, orderBy: { id: 'desc' }, take: 30 })
  return rows.map(({ id, at, userAgent }) => ({ id: String(id), at, device: deviceName(userAgent) }))
}

/** Logs this person out of Accounts everywhere, here too. Sessions inside the apps are theirs and go on. */
export async function endSessions(db: Db, userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } })
}
