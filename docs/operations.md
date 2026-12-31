# Running Accounts

## Settings

[`.env.example`](../.env.example) lists all of them. The server does not start when one is missing.

- `PUBLIC_URL` is part of every token. Changing it later means setting up every app again.
- `AUTH_SECRET` also encrypts the signing keys in the database. **Keep a copy in the password manager**; a
  restored backup is of no use without it.
- Google Cloud: an OAuth client of type "Web application" with the return address
  `<PUBLIC_URL>/api/auth/callback/google`.

## First start

New Reminder must be a version that knows `sensitive` (its `docs/api.md` lists it). An older one ignores the
field and keeps every login code readable for its admins.

1. Migrations run when the container starts. The first Menara sync follows at once.
2. Open `<PUBLIC_URL>/api/health`. It answers 200 when the database and the Menara copy are fine.
3. Make the first admin, in the container's terminal: `bun cli.js admin <nip>`. Later admins are added on
   the page Pegawai.

Behind Cloudflare only: limits per address use the header `cf-connecting-ip`, which a visitor could invent
if the server could be reached directly.

## Add an app

An admin does this on the page Aplikasi. It asks for a name, a client ID that never changes, and the app's callback.
The callback must use https. The app's login page must be `/login` on the same origin: it is the link on the home page,
because `/` is a public page in some apps. `/login?logged_out=1` is registered with it.

The secret is shown once, as three settings for the app. On the same page:

| Button | What happens |
|---|---|
| Ubah | Another name, callback, description or logo, or hide it from the home page; the secret stays |
| Secret baru | The old secret stops at once, so the app cannot log anyone in until it has the new one |
| Matikan | No new logins, and the app leaves the home page. Sessions already open in the app stay |

Everything is recorded on the page Kejadian. When no admin can log in, the container's terminal does the same. For an
app that exists, this gives a new secret and turns it on:

```sh
bun cli.js app suaraku Suaraku \
  https://suaraku.example/api/auth/callback/accounts https://suaraku.example/login
```

The app also appears on the home page, linked to the login page, unless "Tampilkan di beranda" is off. Logging in works
either way, so leave it off while the app is being tested. Without an uploaded logo, `kinara`, `menara`, `suaraku` and `sigura`
use their own (`src/components/app-logo.ts`).

The page asks every app that is on for its login page, from the server. An error or no answer within 8 seconds shows
"Halaman login tidak bisa dibuka".

## Messages to admins

All admins get a WhatsApp message when somebody becomes or stops being an admin, and when an app is added, gets another
callback or secret, or is switched off. The person who did it gets one too, in case it was somebody else with their
account. A message that fails is on the page Kejadian. The commands in the terminal send none.

## Routine work

- **Menara sync** runs inside the server every 5 minutes. It loads everyone, so there is nothing to repair
  after a problem: the next run is complete again. It refuses an answer that misses more than half of the
  pegawai. If that is ever correct, set `deleted` for them in the database first.
- **Uptime check** on `/api/health`: it turns 503 when the Menara copy is older than 30 minutes. Logins keep
  working then, but status changes arrive late.
- **Better Auth updates** within a few days of a security release. Compare the schema
  (`tests/unit/schema.test.ts` does) and run `bun run test:built`.
- **Backups**: this database and `AUTH_SECRET`, stored in different places.

## When someone cannot link

The page Pegawai lists beforehand who cannot link because of their data in Menara. The page Kejadian shows why a code was
not sent.

| Reason | What to do |
|---|---|
| nomor WhatsApp kosong di Menara | Fill it in in Menara, wait 10 minutes |
| nomor WhatsApp dipakai dua pegawai, NIP dipakai dua pegawai | Correct it in Menara |
| nomor belum dikenal New Reminder | Wait for its Menara sync (10 minutes) |
| sudah terhubung dengan akun lain | Check who it is, then "Reset akun" |
| sudah 3 kode dalam satu jam | Wait an hour. If the person did not ask themselves, somebody else is using their NIP; the entries show that Google account partly |
| sudah 100 kode dalam satu jam untuk semua pegawai | Somebody may be guessing: look for many "Kode dikirim" and "Kode salah 5 kali" entries |
| New Reminder tidak bisa dihubungi, 5xx | Check New Reminder |

"Reset akun" removes the Google account and its session here. An app that is already open stays open for up
to 12 hours; turn the account off in that app when it cannot wait.
