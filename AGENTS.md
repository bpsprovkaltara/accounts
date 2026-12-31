# Agent guide: Accounts

## Project overview

The login server for the BPS Provinsi Kalimantan Utara apps. A mistake here opens every app, so prefer the
smallest change and a test that fails without it.

## Commands

- `bun install`, `bunx prisma migrate dev`, `bun run dev`
- `bun run check`: lint, types and the unit tests (no database)
- `bun run test`: all tests of the server code (needs PostgreSQL)
- `bun run build && bun run test:built`: the built server and its pages

## Architecture

| File | Role |
|---|---|
| `src/auth.ts` | Better Auth settings and the check before any token is made |
| `src/handler.ts` | The list of open addresses, and the NIP and code addresses |
| `src/state-cookie.ts` | One Google login cookie per login, so two at the same time both finish |
| `src/pegawai.ts` | Who may log in; codes and linking |
| `src/menara-sync.ts` | Copy of Menara, ending access, cleaning up |
| `src/admin.ts` | What admins may do; every function checks the admin itself |
| `src/server.ts` | Puts it together from the settings; the other files take what they need as arguments |
| `src/routes/` | Pages and thin API routes; `src/routeTree.gen.ts` is generated from them |
| `src/functions.ts` | Every server function: what the pages load and what the admin page does |
| `src/start.ts` | For all server functions: refuse other websites, hide error messages |
| `src/start-entry.ts` | Entry of TanStack Start; starts the Menara sync |
| `src/main.ts` | The server that is shipped: files, headers, clean stop |
| `src/ui/`, `src/styles/bps-tokens.css` | Copies from the BPS design system; fix them there |
| `src/apps.ts` | How an app is stored: its secret, addresses and logo |
| `src/logins.ts` | A person's own list of logins, and ending their sessions |
| `scripts/cli.ts` | First admin, and apps when nobody can open the admin pages; run in the container |

## Invariants and security

- Nobody gets a token without a link to a pegawai who is `AKTIF` or `CUTI`. Two barriers check it: the NIP
  page and the token step. Keep both.
- A link is written only after a correct code. It is its own table, never a field on the user.
- Account linking stays off. New Better Auth addresses stay closed until reviewed.
- A server function is a public address: it finds out itself who is asking and returns only what its page shows.
- `/masuk` and `/nip` get no `validateSearch`: the server checks a signature over their exact address.
- `/api/nip/kirim` answers the same for every NIP, equally fast. The reason goes to the audit log only.
- Never log or store a code, a phone number, a NIP or a full email outside their own tables. Error messages
  must not quote answers from Menara.
- The secret of an app is shown once, to the admin who made it. Only its hash is stored; never log it.
- A logo is only served as PNG or WebP, never SVG: that can hold a script on this origin.
- What the server stores about people is on `/privasi`. Change both together.
- The Menara sync stops on an empty or incomplete answer and changes nothing.
- Times are stored in UTC; `src/db.ts` sets the connection to it.

## Working agreements

- Commit, push, migrate and deploy only when asked. Never use a real WhatsApp number, person or production
  database in a test.
- Text for pegawai is Indonesian; code and documentation are English.

> Follow the workspace rules in `../../WORKFLOW.md` when available. For linked worktrees, resolve the workspace from the main checkout using `git rev-parse --path-format=absolute --git-common-dir`. A standalone clone needs only this repository.

## Verification

| Change | Check |
|---|---|
| Documentation | Links and commands |
| `src/pegawai.ts`, `src/menara-sync.ts`, `src/admin.ts`, `src/apps.ts`, `src/logins.ts` | `bun run check`, `bun run test` |
| `src/auth.ts`, `src/handler.ts`, `src/functions.ts`, pages, build, TanStack Start or Better Auth | `bun run check`, `bun run test`, then the built tests |
| Schema | A new migration, and `tests/unit/schema.test.ts` |

See [testing](docs/testing.md).

## References

[README](README.md), [app contract](docs/app-contract.md), [operations](docs/operations.md),
[testing](docs/testing.md), [decisions](docs/adr/).
