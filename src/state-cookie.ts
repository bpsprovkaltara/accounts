/**
 * Better Auth keeps one `state` cookie per browser, so opening a second Google page made the first one fail.
 * Here every login gets its own cookie, named after its state. On the way back Better Auth is given the cookie of
 * that login under the name it knows, and still checks the signature, the state and the database itself.
 */
const NAME = '__Host-accounts.state'
const STATE = /^[\w-]{32}(?![\w-])/

export async function withOwnStateCookie(request: Request, handler: (request: Request) => Promise<Response>) {
  const returned = STATE.exec(new URL(request.url).searchParams.get('state') ?? '')?.[0]
  const cookies = request.headers.get('cookie')?.split(/; */) ?? []
  const own = cookies.find((cookie) => returned && cookie.startsWith(`${NAME}.${returned}=`))
  const headers = new Headers(request.headers)
  if (own)
    headers.set('cookie', [
      ...cookies.filter((cookie) => !cookie.startsWith(`${NAME}=`)),
      `${NAME}=${own.slice(own.indexOf('=') + 1)}`,
    ].join('; '))

  const response = await handler(own ? new Request(request, { headers }) : request)

  const set = response.headers.getSetCookie()
  response.headers.delete('set-cookie')
  for (const cookie of set) {
    const value = cookie.startsWith(`${NAME}=`) ? cookie.slice(NAME.length + 1) : undefined
    // A new login names its cookie itself; an ended one is the login that just came back.
    const state = value === undefined ? undefined : (STATE.exec(value)?.[0] ?? (own && returned))
    response.headers.append('set-cookie', state ? `${NAME}.${state}=${value}` : cookie)
  }
  return response
}
