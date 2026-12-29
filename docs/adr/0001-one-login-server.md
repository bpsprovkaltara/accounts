# ADR 0001: One login server with Better Auth and Google

Date: 2026-12-29. Status: accepted.

## Context

Menara, Kinara, Suaraku, New Reminder and Sigura each have their own login. Pegawai have several passwords,
and someone who leaves has to be turned off in several places. A `bps.go.id` address cannot be required.

## Decision

- A small separate server speaks standard OpenID Connect. Apps identify people by Menara ID only.
- Google is the way to log in. NIP plus a WhatsApp code links a Google account to a pegawai, once.
- Better Auth, few parts of it, pinned exactly. Everything it offers beyond a short list of addresses is
  closed.
- The Menara copy is a full load every 5 minutes, without a cursor. With a few hundred people it is one
  small request.

## Consequences

- When this server is down nobody can log in anew; open sessions go on, and each app has an emergency admin.
- The provider plugin is young. Updates need attention, and staying with standard OpenID Connect keeps a
  move to another product, such as Keycloak, possible.
- Opening another address or turning on account linking needs a security review.
