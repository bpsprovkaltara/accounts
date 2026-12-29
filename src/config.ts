import { z } from 'zod'

const url = z.url().transform((value) => value.replace(/\/+$/, ''))

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  /** Public address without a path. It is part of every token, so changing it means setting up every app again. */
  PUBLIC_URL: url.refine((value) => new URL(value).origin === value, 'must not have a path'),
  AUTH_SECRET: z.string().min(32),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  MENARA_BASE_URL: url,
  MENARA_API_KEY: z.string().min(1),
  NEW_REMINDER_BASE_URL: url,
  NEW_REMINDER_API_KEY: z.string().min(1),
})

export type Config = z.infer<typeof schema>

/** Names the missing settings, never their values. */
export function readConfig(env: Record<string, string | undefined> = process.env): Config {
  const result = schema.safeParse(env)
  if (result.success) return result.data
  const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))]
  throw new Error(`Missing or invalid settings: ${names.join(', ')}`)
}
