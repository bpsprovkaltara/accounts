import { headers } from 'next/headers'
import { server } from './server'

/** The logged-in Google account, read from the database each time. */
export async function currentUser() {
  const request = await headers() // first, so `next build` knows these pages cannot be made in advance
  const login = await server().auth.api.getSession({ headers: request })
  return login && { id: login.user.id, email: login.user.email }
}
