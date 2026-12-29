import { SignJWT } from 'jose'

/** Google's token address answers with a login for whoever the "code" names. Loaded into the built server with --preload. */
const real = globalThis.fetch
globalThis.fetch = Object.assign(
  async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url !== 'https://oauth2.googleapis.com/token') return real(input as Request, init)
    const code = new URLSearchParams(await new Request(input as Request, init).text()).get('code')!
    const [sub, email = `${sub}@example.com`] = code.split('|') as [string, string?]
    const idToken = await new SignJWT({ email, email_verified: true, name: sub })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('https://accounts.google.com')
      .setAudience('google-client')
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(new Uint8Array(32))
    return Response.json({ access_token: 'x', id_token: idToken, token_type: 'Bearer', expires_in: 3600 })
  },
  { preconnect: real.preconnect },
)
