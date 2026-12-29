/** An error from the database can quote personal data, so only its name and code are logged. */
export function errorName(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown'
  const { name, message, code } = error as Error & { code?: unknown }
  // Better Auth writes these about its settings, for example that AUTH_SECRET does not fit the database.
  if (name === 'Error' || name === 'BetterAuthError') return message
  return typeof code === 'string' ? `${name} ${code}` : name
}

export const logFailure = (what: string, error: unknown) => console.error(`[${what}] failed:`, errorName(error))
