# Rules for every app that uses this login

1. **Standard OpenID Connect.** Authorization code with PKCE, `state` and `nonce`. Do not use anything
   that only works with Better Auth.
2. **Find the account by `menara_id`** in the ID token. Never by email or name. Not by `sub` either: it
   changes when a link is reset.
3. **No account, no entry.** Show a clear message. A login never creates an account and never raises a role.
4. **Roles come from the app's own database.**
5. **Sync from Menara every 10 minutes**, and check the account again at most one minute later. This server
   cannot close a session that is already open in an app.
6. **A session made through this login lasts 12 hours at most.**
7. **Put the login behind a setting**, so it can be turned off without a release.
8. **Keep one emergency local admin**: a long random password in the password manager, not for daily work,
   every login recorded, tested every three months.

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

## Logging out

"Keluar" in Auth.js and next-auth only ends the app's own session. Give the app a small logout address that
clears its cookies and sends the browser to:

```
<issuer>/oauth2/end-session?id_token_hint=<the saved ID token>&post_logout_redirect_uri=<registered address>
```

Other apps that are open stay open. If the person logged in again after opening this app, one extra
confirmation page appears.
