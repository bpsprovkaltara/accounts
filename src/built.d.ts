/** Made by `vite build` from start-entry.ts, so it is not there yet when types are checked. */
declare module '*/dist/server/start-entry.js' {
  const start: { fetch(request: Request): Promise<Response> }
  export default start
  export const messagesSent: () => Promise<unknown>
}
