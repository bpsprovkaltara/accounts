# ADR 0002: TanStack Start instead of Next.js

Date: 2026-12-29. Status: accepted.

## Context

New Reminder moved to TanStack Start on `Bun.serve` (its ADR 0008). Accounts used Next.js. Nothing was broken;
one web framework for both is easier to learn and to maintain.

## Decision

- TanStack Start on Vite, served by our own `Bun.serve`, without Nitro. `bun build` puts everything into one
  `server.js`.
- Pages stay rendered on the server and load their data with server functions. New Reminder avoids both, because
  other apps need its REST API anyway. Accounts has no such API, and here the server must decide before anything is
  sent: a redirect for someone not logged in, a 404 for someone who is not an admin.
- The login code (`auth.ts`, `handler.ts`, `pegawai.ts`), the addresses, the settings and the database stay the same.

## Consequences

- What Next.js did is now our code: files, headers, `no-store` on pages, a clean stop (`src/main.ts`) and hiding
  error messages from the browser (`src/start.ts`).
- Better Auth must stay `external` in `vite.config.ts`. Start would bundle half of it, and with two copies a login
  no longer returns to the app.
- TanStack Start is young, so it is pinned exactly. Updates need the built tests.
- There is no migration: the previous image is a full rollback.
