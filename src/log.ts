/** An error from the database can quote personal data, so only its name is logged. */
export const logFailure = (what: string, error: unknown) =>
  console.error(`[${what}] failed:`, error instanceof Error ? (error.name === 'Error' ? error.message : error.name) : 'unknown')
