import { createHash, randomBytes } from 'node:crypto'
import type { Auth } from './auth'
import type { Db } from './db'

export type AppInput = { clientId: string; name: string; redirectUris: string[]; logoutUris: string[] }

/**
 * Adds an app, or replaces it with a new secret. The secret is returned once; only its hash is stored.
 * A logout address is the login page of the app (`/login`, on the origin of its callback); the same page marked
 * "just logged out" is allowed with it.
 */
export async function saveApp(auth: Auth, { clientId, name, redirectUris, logoutUris }: AppInput): Promise<string> {
  const login = new URL('/login', redirectUris[0]).href
  if (logoutUris.some((url) => url !== login)) throw new Error(`The logout address must be ${login}`)
  const secret = randomBytes(32).toString('hex')
  const { adapter } = await auth.$context
  const where = [{ field: 'clientId', value: clientId }]
  const data = {
    clientSecret: createHash('sha256').update(secret).digest('base64url'),
    name,
    redirectUris,
    postLogoutRedirectUris: [...new Set(logoutUris.flatMap((url) => [url, new URL('/login?logged_out=1', url).href]))],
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
  }
  if (await adapter.findOne({ model: 'oauthClient', where })) await adapter.update({ model: 'oauthClient', where, update: data })
  else await adapter.create({ model: 'oauthClient', data: { clientId, createdAt: new Date(), ...data } })
  return secret
}

/** The apps on the home page: their name, and their login page, also for an app that was saved with another address. */
export async function connectedApps(db: Db) {
  const rows = await db.oauthClient.findMany({
    where: { disabled: false },
    select: { clientId: true, name: true, postLogoutRedirectUris: true },
    orderBy: { name: 'asc' },
  })
  return rows.flatMap(({ clientId, name, postLogoutRedirectUris: [url] }) =>
    url ? [{ id: clientId, name: name ?? clientId, url: new URL('/login', url).href }] : [],
  )
}
