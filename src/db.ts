import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient, type Prisma } from '@/generated/prisma/client'

// Prisma sends times in UTC without saying so. Any other time zone here would store them hours off.
export const createDb = (connectionString: string) =>
  new PrismaClient({ adapter: new PrismaPg({ connectionString, options: '-c TimeZone=UTC' }) })

export type Db = PrismaClient
export type Tx = Prisma.TransactionClient

/** Makes others with the same name wait until this transaction ends. */
export const lock = (tx: Tx, name: 'link_code' | 'menara_sync' | 'admins') =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`
