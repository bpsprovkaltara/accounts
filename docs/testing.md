# Testing

| Command | What it does |
|---|---|
| `bun run test` | Login, sync, admin and schema tests, with the server's own code in the test process |
| `bun run build && bun run test:built` | The same login tests against the built server, the pages in a headless browser, and a stop while a code is being sent |
| `bun run check` | Lint, types and `bun run test` |

Both need a local PostgreSQL. They create and drop `accounts_memory_test` and `accounts_built_test`; set
`TEST_DATABASE_URL` (without a database name) to use another server. They use ports 4600 to 4605.

Google, Menara and New Reminder are pretend servers in `tests/harness.ts` and `tests/fake-google.ts`. Two
small apps there use the same login libraries as our real apps. All people are fictional, and no test can
send a real WhatsApp message.

`SCREENSHOTS=<folder> bun run test:built` keeps pictures of the pages. The first time, install the browser
with `bunx playwright install chromium`.

Run the built tests for every change to addresses, headers, the build or TanStack Start: only the built server
shows how these work together. A second copy of Better Auth in the bundle, for example, breaks the way back to
the app and nothing else.
