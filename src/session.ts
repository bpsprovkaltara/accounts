import { getRequest } from '@tanstack/react-start/server'
import { server } from './server'

/** The logged-in Google account, read from the database each time. */
export async function currentUser() {
  const login = await server().auth.api.getSession({ headers: getRequest().headers })
  return login && { id: login.user.id, email: login.user.email }
}
