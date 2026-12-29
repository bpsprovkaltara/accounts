import handler, { createServerEntry } from '@tanstack/react-start/server-entry'
import { logFailure } from './log'
import { syncMenara } from './menara-sync'
import { server } from './server'

const EVERY_MS = 5 * 60 * 1000

/** Starts the Menara sync with the server, so it needs no schedule or public address of its own. */
function startSync() {
  const { db, config } = server() // stops the start when a setting is missing
  const run = () => syncMenara(db, config).catch((error) => logFailure('menara-sync', error))
  void run()
  setInterval(run, EVERY_MS)
}

// `vite dev` loads this file again after every change.
const shared = globalThis as { accountsSync?: true }
if (!shared.accountsSync) {
  startSync()
  shared.accountsSync = true
}

// For main.ts, which would otherwise get its own copy with an empty list.
export { messagesSent } from './pegawai'

export default createServerEntry({ fetch: (request) => handler.fetch(request) })
