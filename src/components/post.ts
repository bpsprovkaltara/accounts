/** Status 0 means the server could not be reached. */
export async function post(path: string, body: object): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { ok: response.ok, status: response.status, body: (await response.json().catch(() => null)) ?? {} }
  } catch {
    return { ok: false, status: 0, body: {} }
  }
}
