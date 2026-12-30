# Rules for every app that uses this login

1. **Standard OpenID Connect.** Authorization code with PKCE, `state` and `nonce`. Do not use anything
   that only works with Better Auth.
2. **Find the account by `menara_id`** in the ID token. Never by email or name. Not by `sub` either: it
   changes when a link is reset.
3. **No account, no entry.** Show a clear message. A login never creates an account and never raises a role.
4. **Roles come from the app's own database.**
5. **Sync from Menara every 10 minutes**, and check the account again at most one minute later. This server
   cannot close a session that is already open in an app.
6. **A session made through this login lasts 12 hours at most**, counted from the login. Using the app does
   not extend it. In Auth.js, `maxAge` alone is renewed on every read: keep the end time in the token, never
   update it, and end the session after it, also where the token is read directly.
7. **Put the login behind a setting**, so it can be turned off without a release.
8. **Keep one emergency local admin**: a long random password in the password manager, not for daily work,
   every login recorded, tested every three months.
9. **Only pegawai who are `AKTIF` or `CUTI` and not deleted get in**, at login and whenever the account is
   checked again. Every other status is refused.

## Who decides what

| Layer | Owner | Answers |
|---|---|---|
| Identity | Accounts | Who is this: `menara_id`. No roles |
| Employment | Menara | Status, basic details and the basic `PEGAWAI` account |
| Domain roles | Each app | What the person may do there. Each app keeps its own roles; a sync never overwrites them |

An app for managers only (New Reminders) creates no accounts for all pegawai and lets in only the managers it
already knows.

## Connection

| | |
|---|---|
| Issuer | `<PUBLIC_URL>/api/auth` |
| Discovery | `<issuer>/.well-known/openid-configuration` |
| Provider ID in Auth.js and next-auth | `accounts` |
| Return address | `<app>/api/auth/callback/accounts` (Auth.js and next-auth) |
| Client authentication | `client_secret_basic` |
| Scopes | `openid profile email` |
| ID token | RS256, valid 12 hours, claim `menara_id` |
| Not available | Userinfo, refresh tokens, consent, self-registration |

The client ID and secret come from [the server command](operations.md#add-an-app).

Auth.js 5:

```ts
{
  id: 'accounts',
  name: 'Accounts',
  type: 'oidc',
  issuer: `${process.env.ACCOUNTS_URL}/api/auth`,
  clientId: process.env.ACCOUNTS_CLIENT_ID,
  clientSecret: process.env.ACCOUNTS_CLIENT_SECRET,
  checks: ['pkce', 'state', 'nonce'],
}
```

next-auth 4 needs `type: 'oauth'`, `wellKnown`, `idToken: true` and the scopes in `authorization`. Both
setups run in [`tests/harness.ts`](../tests/harness.ts), including keeping `menara_id` in the session.

## Silent check on the login page

The app's `/login` page asks Accounts once, with a top-level redirect and `prompt=none`, whether the person is
already logged in.

- Skip it when there is a local session that the database still accepts, when login through Accounts is off,
  when the address has `logged_out=1`, `local=1`, `sso_error` or `error`, or when the guard cookie exists.
- Set the guard cookie (`sso_probe=1`, `HttpOnly`, `SameSite=Lax`, 60 seconds) before redirecting, so it
  cannot loop.
- `login_required`, `interaction_required`, `account_selection_required` and `consent_required` are normal
  answers: show the login page without an error.

**Auth.js** turns `login_required` and `access_denied` into `/login?error=OAuthCallbackError` and drops the
destination. Wrap the callback route: read `error` from the query before Auth.js does. An error from Auth.js
itself (`state`, PKCE or `nonce` wrong or expired; its cookies last 15 minutes, a first login may take 30)
means: go on if the app already has a valid session, else start again once, else show "login failed".

## Login in a new tab

The button on `/login` opens the login in a full new tab (`window.open(url, '_blank')`, no window size). If the
browser blocks it, continue in the same tab. The new tab ends on a page of the app's own origin that talks to
the first tab over `BroadcastChannel`, not `window.opener` (Google's `Cross-Origin-Opener-Policy` cuts it).

1. The new tab sends the result with a request ID.
2. The first tab answers, closes the tab if it still can, and goes to the destination.
3. The new tab closes itself **only after that answer**. Without one within a second, it goes to the
   destination itself. If it is still open after closing, it says that the tab may be closed.

The first tab accepts a success from any request ID (the session is for the whole browser) and a failure only
for its own.

## Logging out

"Keluar" in Auth.js and next-auth only ends the app's own session. Give the app a small logout address that
clears its cookies and sends the browser to:

```
<issuer>/oauth2/end-session?id_token_hint=<the saved ID token>&post_logout_redirect_uri=<app>/login?logged_out=1
```

Accounts allows only the registered login page, `<app>/login`, and that page with `?logged_out=1`. The mark
stops the silent check from logging the person straight back in.

Other apps that are open stay open. If the person logged in again after opening this app, one extra
confirmation page appears.
