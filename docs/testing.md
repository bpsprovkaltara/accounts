# Testing

| Command | What it does |
|---|---|
| `bun run check` | Lint, types and the unit tests |
| `bun run test:unit` | Settings, phone numbers, masked emails, the schema, the parts of the pages and the coverage gate; no database or network |
| `bun run test:integration` | Login, sync and admin tests, with the server's own code in the test process and a real PostgreSQL |
| `bun run test` | Both of these |
| `bun run test:coverage` | `bun run test`, then the coverage thresholds below. CI runs this one |
| `bun run build && bun run test:built` | The same login tests against the built server, the pages in a headless browser, and a stop while a code is being sent |

All except `check` and `test:unit` need a local PostgreSQL. They create and drop `accounts_memory_test` and `accounts_built_test`; set
`TEST_DATABASE_URL` (without a database name) to use another server. They use ports 4600 to 4605.

Google, Menara and New Reminder are pretend servers in `tests/harness.ts` and `tests/fake-google.ts`. Two
small apps there use the same login libraries as our real apps. All people are fictional, and no test can
send a real WhatsApp message.

`SCREENSHOTS=<folder> bun run test:built` keeps pictures of the pages, on a phone and on a laptop. `fits` checks
that every login page stays on one screen without scrolling; `look` waits until nothing moves. The first time, install the browser
with `bunx playwright install chromium`.

Run the built tests for every change to addresses, headers, the build or TanStack Start: only the built server
shows how these work together. A second copy of Better Auth in the bundle, for example, breaks the way back to
the app and nothing else.

## Lanes

- **server-bun**: the server code under `bun test --isolate`. It carries most of the tests.
- **docker**: the CI job `image` builds the image, migrates an empty database, starts it and runs its command.
- The browser is only for what needs one: the pages and the whole login on the built server. `test:built` takes the
  machine's browser slot through `scripts/browser-slot.sh`.

## Roles

| Role | Account in the tests | May |
|---|---|---|
| Admin | `google-ani` in the page tests, `ani` in the admin tests | Open `/admin`, `/aplikasi` and `/kejadian`, reset links, add and remove other admins, add and change apps |
| Pegawai, linked | `google-budi` in the page tests, `budi` in the admin tests | Log in to the apps, open `/riwayat`; `/admin`, `/aplikasi` and `/kejadian` are refused |
| Not linked | `belum` | Only the NIP page; gets no code or token for an app |

There are no passwords: every login goes through the pretend Google.

## Scenarios

| Category | Where |
|---|---|
| Login and session | `tests/login.test.ts` |
| Who may do what, with refusals | `tests/admin.test.ts`, "not an admin" in `tests/pages.test.ts`, "unlinked" in `tests/login.test.ts` |
| One person cannot reach another's account | "a link cannot be changed or taken over", "another website cannot use my login" in `tests/login.test.ts` |
| Agreement with Menara and New Reminder | `tests/menara-sync.test.ts`, "New Reminder down" in `tests/login.test.ts` |
| Two at the same moment | "two Google pages at the same time" in `tests/login.test.ts`, "two admins removing each other", "two syncs at the same time", "3 codes an hour" |
| Limits and headers | "limits per address" in `tests/admin.test.ts`, "security headers" in `tests/pages.test.ts` |

## Coverage

`scripts/coverage-gate.ts` counts every file in `src/`, also those no test loads, except generated files and the design
system copies. The routes and the start of the server count as 0%: they are tested in the built server, where Bun
cannot measure them. The server logic itself is close to 100%.

| Metric | Baseline | Threshold | Measured on | Follow-up |
|---|---|---|---|---|
| lines | 59.8% | 59 | 29 December 2026 | [Reach 80%](https://github.com/bpsprovkaltara/accounts/issues/7) |
| functions | 50.2% | 50 | 29 December 2026 | [Reach 80%](https://github.com/bpsprovkaltara/accounts/issues/7) |

Thresholds only go up.
