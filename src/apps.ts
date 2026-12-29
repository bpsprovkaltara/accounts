import { createHash, randomBytes } from 'node:crypto'
import type { Auth } from './auth'

export type AppInput = { clientId: string; name: string; redirectUris: string[]; logoutUris: string[] }

/** Adds an app, or replaces it with a new secret. The secret is returned once; only its hash is stored. */
export async function saveApp(auth: Auth, { clientId, name, redirectUris, logoutUris }: AppInput): Promise<string> {
  const secret = randomBytes(32).toString('hex')
  const { adapter } = await auth.$context
  const where = [{ field: 'clientId', value: clientId }]
  const data = {
    clientSecret: createHash('sha256').update(secret).digest('base64url'),
    name,
    redirectUris,
    postLogoutRedirectUris: logoutUris,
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
