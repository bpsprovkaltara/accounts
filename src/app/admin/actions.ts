'use server'

import { revalidatePath } from 'next/cache'
import { addAdmin, removeAdmin, resetLink, searchPegawai } from '@/admin'
import { server } from '@/server'
import { currentUser } from '@/session'

// Each function in admin.ts checks again that this person is an admin.
const userId = async () => (await currentUser())?.id ?? ''

export async function search(text: string) {
  return searchPegawai(server().db, await userId(), String(text))
}

const CHANGES = { reset: resetLink, tambah: addAdmin, hapus: removeAdmin }
export type Change = keyof typeof CHANGES

export async function change(what: Change, menaraId: string) {
  if (!Object.hasOwn(CHANGES, what)) throw new Error('Unknown action')
  await CHANGES[what](server().db, await userId(), String(menaraId))
  revalidatePath('/admin')
}
