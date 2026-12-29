const EVERY_MS = 5 * 60 * 1000

/** Starts the Menara sync with the server, so it needs no schedule or public address of its own. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { server } = await import('./server')
  const { syncMenara } = await import('./menara-sync')
  const { db, config } = server() // stops the start when a setting is missing
  const run = () =>
    syncMenara(db, config).catch((error) =>
      // A database error can quote personal data, so only its name is logged.
      console.error('[menara-sync] failed:', error instanceof Error ? (error.name === 'Error' ? error.message : error.name) : 'unknown'),
    )
  void run()
  setInterval(run, EVERY_MS)
}
