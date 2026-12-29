import { expect, test } from 'bun:test'
import { getAuthTables } from 'better-auth/db'
import { createAuth } from '@/auth'
import { createDb } from '@/db'

test('the Prisma schema has every table and field this Better Auth version needs', async () => {
  const db = createDb('postgresql://localhost/unused')
  const auth = createAuth({ db, baseURL: 'http://localhost:4600', secret: 'x'.repeat(32), google: { clientId: 'x', clientSecret: 'x' } })
  const schema = await Bun.file('prisma/schema.prisma').text()
  const missing: string[] = []
  for (const table of Object.values(getAuthTables(auth.options))) {
    const model = new RegExp(`model ${table.modelName} \\{(.*?)\\n\\}`, 'si').exec(schema)?.[1]
    for (const field of Object.keys(table.fields))
      if (!model || !new RegExp(`^\\s+${field}\\s`, 'm').test(model)) missing.push(`${table.modelName}.${field}`)
  }
  expect(missing).toEqual([])
})
