# Accounts

One login for the apps of BPS Provinsi Kalimantan Utara. Pegawai log in with Google; the first time they
prove who they are with their NIP and a code sent by WhatsApp. Each app then receives the person's Menara
ID and keeps deciding what that person may do. Not live yet.

## Features

- Standard OpenID Connect login for our own apps, without a consent screen
- One Google account for one pegawai, linked with a WhatsApp code sent to the number in Menara
- Menara decides who may log in: `AKTIF` and `CUTI`. Everyone else loses access within minutes
- Admin pages: who can and cannot link yet, reset a link, choose admins, add apps with a logo, see which app is down,
  search what happened
- Admins get a WhatsApp message when an admin, a secret or the address of an app changes
- Pegawai see their own logins and can log out everywhere

## Technology

Bun, TanStack Start, Better Auth with its `oauth-provider` plugin (pinned exactly), Prisma and PostgreSQL.

## Quick start

Needs Bun and a local PostgreSQL 18.

```sh
bun install
createdb accounts_dev
cp .env.example .env        # fill in every setting
bunx prisma migrate dev
bun run dev                 # http://localhost:3010
```

`bun run check` runs lint, types and the unit tests; `bun run test` runs all tests of the server code. See [testing](docs/testing.md).

## Documentation

- [Rules for every app that uses this login](docs/app-contract.md)
- [Running it: settings, first start, routine work, problems](docs/operations.md)
- [Testing](docs/testing.md)
- [Decisions](docs/adr/)
