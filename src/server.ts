import { createAuth } from './auth'
import { readConfig } from './config'
import { createDb } from './db'
import { createHandler } from './handler'
import { createSendWhatsApp } from './whatsapp'

function createServer() {
  const config = readConfig()
  const db = createDb(config.DATABASE_URL)
  const secret = config.AUTH_SECRET
  const auth = createAuth({
    db,
    secret,
    baseURL: config.PUBLIC_URL,
    google: { clientId: config.GOOGLE_CLIENT_ID, clientSecret: config.GOOGLE_CLIENT_SECRET },
  })
  const sendWhatsApp = createSendWhatsApp(config)
  const handler = createHandler({ auth, db, secret, origin: config.PUBLIC_URL, sendWhatsApp })
  return { config, db, auth, handler, sendWhatsApp }
}

const shared = globalThis as { accountsServer?: ReturnType<typeof createServer> }

/** Built on first use, so importing this file needs no settings. */
export const server = () => (shared.accountsServer ??= createServer())
