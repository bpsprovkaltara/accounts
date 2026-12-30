import { saveApp } from '../src/apps'
import { audit } from '../src/audit'
import { server } from '../src/server'

const USAGE = `accounts:
  admin <nip>                                              make this pegawai an admin
  app <client-id> <name> <redirect-uri> <login-page>       add an app, or give it a new secret`

const [command, ...args] = process.argv.slice(2)
const { db, auth } = server()

if (command === 'admin' && args.length === 1) {
  const found = await db.pegawai.findMany({ where: { nip: args[0], deleted: false } })
  if (found.length !== 1) throw new Error(`${found.length} pegawai have this NIP. Has the Menara sync run?`)
  const { menaraId, namaLengkap } = found[0]!
  const { count } = await db.admin.createMany({ data: { menaraId }, skipDuplicates: true })
  if (count) await audit(db, 'admin_added', { menaraId, detail: 'command on the server' })
  console.log(`${namaLengkap} is an admin.`)
} else if (command === 'app' && args.length === 4) {
  const [clientId, name, redirectUri, logoutUri] = args as [string, string, string, string]
  const secret = await saveApp(auth, { clientId, name, redirectUris: [redirectUri], logoutUris: [logoutUri] })
  await audit(db, 'app_saved', { detail: clientId })
  console.log(`Client ID: ${clientId}\nClient secret (shown once): ${secret}`)
} else {
  console.error(USAGE)
  process.exitCode = 1
}
await db.$disconnect()
