import { oauthProvider } from '@better-auth/oauth-provider'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { APIError } from 'better-auth/api'
import { jwt } from 'better-auth/plugins/jwt'
import { allowHttp } from './apps'
import { audit } from './audit'
import type { Db } from './db'
import { errorName } from './log'
import { allowedPegawai } from './pegawai'

const LOGIN_SECONDS = 12 * 60 * 60
// Only the login itself needs them.
const withoutGoogleTokens = async () => ({ data: { accessToken: null, refreshToken: null, idToken: null } })

export type AuthConfig = {
  db: Db
  baseURL: string
  secret: string
  google: { clientId: string; clientSecret: string }
}

export function createAuth({ db, baseURL, secret, google }: AuthConfig) {
  const requirePegawai = async (userId: string | undefined) => {
    const menaraId = userId && (await allowedPegawai(db, userId))
    if (!menaraId)
      throw new APIError('FORBIDDEN', {
        error: 'access_denied',
        error_description: 'account is not linked to an active pegawai',
      })
    return menaraId
  }

  return betterAuth({
    baseURL,
    secret,
    database: prismaAdapter(db, { provider: 'postgresql', transaction: true }),
    socialProviders: { google: { ...google, disableIdTokenSignIn: true, prompt: 'select_account' } },
    account: { accountLinking: { enabled: false } },
    session: { expiresIn: LOGIN_SECONDS, disableSessionRefresh: true },
    advanced: {
      // Explicit, because Better Auth turns the origin check off when NODE_ENV is "test".
      disableOriginCheck: false,
      disableCSRFCheck: false,
      // With `__Host-` a browser takes this cookie only from this site, so another site on our domain cannot
      // plant one that makes a person link the wrong Google account. Better Auth itself would add `__Secure-`.
      cookiePrefix: '__Host-accounts',
      useSecureCookies: false,
      defaultCookieAttributes: { secure: true },
      // Cloudflare always sets this one itself; x-forwarded-for can be started by the visitor.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
    // Per IP address. One office and each app server share one address, so these only stop floods; guessing
    // is stopped by the limits on codes. Short windows, because a count only resets after a quiet window.
    // shortcut: counted in memory, move to the database when more than one copy of this server runs.
    rateLimit: {
      enabled: true,
      window: 10,
      max: 100,
      customRules: {
        '/sign-in/social': { window: 10, max: 60 },
        '/oauth2/authorize': { window: 10, max: 300 },
        '/oauth2/token': { window: 10, max: 300 },
      },
    },
    // Thrown to `routes/api/$.ts`: Better Auth itself would write the complete error to the log.
    onAPIError: { errorURL: `${baseURL}/gagal`, throw: true },
    logger: {
      log: (level, message, ...details) =>
        console[level](
          `[Better Auth] ${message}`,
          ...details.flatMap((detail) => (detail instanceof Error ? detail : Object.values(detail ?? {}))).filter((value) => value instanceof Error).map(errorName),
        ),
    },
    telemetry: { enabled: false },
    databaseHooks: {
      account: { create: { before: withoutGoogleTokens }, update: { before: withoutGoogleTokens } },
      session: {
        create: {
          after: async ({ userId, userAgent }) => {
            await db.loginLog.create({ data: { userId, userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 500) : null } })
            const menaraId = await allowedPegawai(db, userId)
            if (menaraId && (await db.admin.count({ where: { menaraId } })))
              await audit(db, 'admin_login', { actorId: menaraId, menaraId })
          },
        },
      },
    },
    plugins: [
      // RS256 is the only algorithm all three client libraries accept without extra settings.
      jwt({ jwks: { keyPairConfig: { alg: 'RS256' } }, disableSettingJwtHeader: true }),
      oauthProvider({
        loginPage: '/masuk',
        consentPage: '/gagal',
        scopes: ['openid', 'profile', 'email'],
        requireOpenId: true,
        // Web apps must use https; plain http only between local servers.
        allowInsecureRedirectUri: (url) => allowHttp(baseURL, url),
        grantTypes: ['authorization_code'],
        idTokenExpiresIn: LOGIN_SECONDS,
        // The first login includes waiting for a WhatsApp code; the default of 10 minutes is short for that.
        signedQueryExpiresIn: 30 * 60,
        // Closed: apps are added by our own admins (`src/admin.ts`) or `scripts/cli.ts`.
        clientPrivileges: () => false,
        resourcePrivileges: () => false,
        postLogin: {
          page: '/nip',
          shouldRedirect: async ({ user }) => !(await allowedPegawai(db, user.id)),
          consentReferenceId: () => undefined,
        },
        // Runs for every grant before any token exists, so nothing is issued without a pegawai.
        customTokenResponseFields: async ({ user }) => {
          await requirePegawai(user?.id)
          return {}
        },
        customIdTokenClaims: async ({ user }) => ({ menara_id: await requirePegawai(user.id) }),
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
