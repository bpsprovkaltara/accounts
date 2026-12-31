import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Db, Tx } from './db'

export type AppInput = { clientId: string; name: string; redirectUris: string[]; logoutUris: string[] }

/** The secret is for the app and is shown once; only its hash is stored. */
export function createSecret() {
  const secret = randomBytes(32).toString('hex')
  return { secret, clientSecret: createHash('sha256').update(secret).digest('base64url') }
}

/**
 * What is stored for the addresses of an app. After logging out it may only return to its login page (`/login`, on
 * the origin of its callback), also when that is marked "just logged out".
 */
export const addresses = (redirectUris: string[]) => ({
  redirectUris,
  postLogoutRedirectUris: ['/login', '/login?logged_out=1'].map((path) => new URL(path, redirectUris[0]).href),
})

/** Plain http is only for servers on one machine, so only when this server runs there too. */
export const allowHttp = (publicUrl: string, url: URL) => publicUrl.startsWith('http://localhost:') && url.hostname === 'localhost'

/** The callback as it is stored, or null when it cannot be one. */
export function callbackAddress(publicUrl: string, text: string): string | null {
  const url = URL.parse(text.trim())
  if (!url || url.username || url.password || url.hash || url.pathname === '/' || url.href.includes('*')) return null
  return url.protocol === 'https:' || (url.protocol === 'http:' && allowHttp(publicUrl, url)) ? url.href : null
}

const settings = ({ clientId, name, redirectUris }: Omit<AppInput, 'logoutUris'>, clientSecret: string) => ({
  clientId,
  clientSecret,
  name,
  ...addresses(redirectUris),
  scopes: ['openid', 'profile', 'email'],
  grantTypes: ['authorization_code'],
  responseTypes: ['code'],
  tokenEndpointAuthMethod: 'client_secret_basic',
  applicationType: 'web',
  requirePKCE: true,
  skipConsent: true,
  enableEndSession: true,
  disabled: false,
  updatedAt: new Date(),
})
export const newApp = (...app: Parameters<typeof settings>) => ({ id: randomUUID(), createdAt: new Date(), ...settings(...app) })

/** Adds an app, or replaces it with a new secret. Returns the secret. */
export async function saveApp(db: Db | Tx, { logoutUris, ...input }: AppInput): Promise<string> {
  const login = new URL('/login', input.redirectUris[0]).href
  if (logoutUris.some((url) => url !== login)) throw new Error(`The logout address must be ${login}`)
  const { secret, clientSecret } = createSecret()
  await db.oauthClient.upsert({
    where: { clientId: input.clientId },
    create: newApp(input, clientSecret),
    update: settings(input, clientSecret),
  })
  return secret
}

/** The login page of an app, also for one that was saved with another address. */
export const loginPage = (redirectUris: string[]) => URL.parse('/login', redirectUris[0])?.href

/** The address of a logo; another logo gets another address. */
export const logoAddress = (clientId: string, logoAt: Date | null | undefined) =>
  logoAt ? `/api/logo/${clientId}?v=${logoAt.getTime()}` : null

const MAX_LOGO_BYTES = 150_000

/** The type of a picture by its first bytes, or null when it is no logo we show. Never SVG: that can hold a script. */
export function logoType(bytes: Uint8Array): 'image/webp' | 'image/png' | null {
  if (bytes.length > MAX_LOGO_BYTES) return null
  const start = Buffer.from(bytes.subarray(0, 12)).toString('latin1')
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'image/webp'
  return start.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png' : null
}

/** For everyone: a logo is no secret, and the home page shows it. */
export async function logoResponse(db: Db, clientId: string): Promise<Response> {
  const logo = (await db.appDetail.findUnique({ where: { clientId }, select: { logo: true } }))?.logo
  const type = logo && logoType(logo)
  if (!type) return new Response('Not found', { status: 404 })
  return new Response(logo, { headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' } })
}

/** The apps on the home page. */
export async function connectedApps(db: Db) {
  const rows = await db.oauthClient.findMany({
    where: { disabled: false, OR: [{ detail: null }, { detail: { hidden: false } }] },
    select: { clientId: true, name: true, redirectUris: true, detail: { select: { description: true, logoAt: true } } },
    orderBy: { name: 'asc' },
  })
  return rows.flatMap(({ clientId, name, redirectUris, detail }) => {
    const url = loginPage(redirectUris)
    return url ? [{ id: clientId, name: name ?? clientId, url, text: detail?.description ?? null, logo: logoAddress(clientId, detail?.logoAt) }] : []
  })
}
