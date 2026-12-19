# SassyAuth

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Status: experimental](https://img.shields.io/badge/Status-experimental-orange.svg)](SECURITY.md)
[![e2e](https://github.com/rlondner/sassy-auth/actions/workflows/e2e.yml/badge.svg)](https://github.com/rlondner/sassy-auth/actions/workflows/e2e.yml)
[![typecheck](https://github.com/rlondner/sassy-auth/actions/workflows/typecheck.yml/badge.svg)](https://github.com/rlondner/sassy-auth/actions/workflows/typecheck.yml)
[![unit tests](https://github.com/rlondner/sassy-auth/actions/workflows/unit-tests.yml/badge.svg)](https://github.com/rlondner/sassy-auth/actions/workflows/unit-tests.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![pnpm](https://img.shields.io/badge/pnpm-%3E%3D9-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)

**An open-source, self-hosted, multitenant authentication and authorization server with a batteries-included admin console.** Your apps stop shipping their own login pages, session stores, and permission tables: they redirect to SassyAuth, receive an RS256 JWT carrying the user's org and effective permissions, and verify it independently against a JWKS endpoint.

It models four things — **apps**, **orgs**, **users**, and **permissions/roles** — so one deployment can serve several products, each with its own tenants, without any of them sharing a permission namespace or an admin UI.

## Table of Contents

- [SassyAuth](#sassyauth)
  - [Who it's for](#who-its-for)
  - [Permissions that reach the API, not just the UI](#permissions-that-reach-the-api-not-just-the-ui)
  - [Screenshots](#screenshots)
  - [Quick Start (Docker)](#quick-start-docker)
  - [Deployment](#deployment)
  - [Quick Start (Flox)](#quick-start-flox)
  - [What SassyAuth is not](#what-sassyauth-is-not)
  - [How it compares](#how-it-compares)
  - [The name](#the-name)
  - [Table of Contents](#table-of-contents)
  - [Prerequisites](#prerequisites)
  - [Project Structure](#project-structure)
  - [Getting Started](#getting-started)
    - [1. Clone and install dependencies](#1-clone-and-install-dependencies)
    - [2. Configure environment variables](#2-configure-environment-variables)
    - [3. Set up the database](#3-set-up-the-database)
    - [4. Generate the Prisma client](#4-generate-the-prisma-client)
    - [5. Seed platform data](#5-seed-platform-data)
    - [6. Local HTTPS certificates (auth-server)](#6-local-https-certificates-auth-server)
    - [6b. Optional — Caddy proxy for prod-like hostnames (Windows only)](#6b-optional--caddy-proxy-for-prod-like-hostnames-windows-only)
    - [7. Start the development servers](#7-start-the-development-servers)
  - [RSA Key Pair Generation](#rsa-key-pair-generation)
  - [Environment Variables](#environment-variables)
    - [Required](#required)
    - [Admin console](#admin-console)
    - [Rate limiting (optional)](#rate-limiting-optional)
    - [Cookie security (`NODE_ENV`, `COOKIE_SECURE`, `COOKIE_PREFIX`, `COOKIE_DOMAIN`)](#cookie-security-node_env-cookie_secure-cookie_prefix-cookie_domain)
    - [Password policy (optional)](#password-policy-optional)
    - [Legal consent — Privacy Policy / Terms / GDPR (optional)](#legal-consent--privacy-policy--terms--gdpr-optional)
    - [Signup captcha (optional)](#signup-captcha-optional)
    - [Observability (optional)](#observability-optional)
    - [Email (optional)](#email-optional)
    - [Test credentials (optional)](#test-credentials-optional)
    - [Social providers (optional)](#social-providers-optional)
  - [Auth Flows](#auth-flows)
    - [Flow A: OAuth2 Authorization Code with PKCE (S256)](#flow-a-oauth2-authorization-code-with-pkce-s256)
    - [Flow B: Direct Login](#flow-b-direct-login)
    - [Flow C: Invite + Accept](#flow-c-invite--accept)
    - [OIDC support](#oidc-support)
  - [JWKS and Token Verification](#jwks-and-token-verification)
  - [Two-Factor Authentication (2FA)](#two-factor-authentication-2fa)
  - [Social Sign-In](#social-sign-in)
  - [Activation Webhook](#activation-webhook)
  - [Activation Email Branding](#activation-email-branding)
  - [API Reference](#api-reference)
    - [API documentation](#api-documentation)
  - [Self-serve Registration (`POST /api/register`)](#self-serve-registration-post-apiregister)
    - [Request](#request)
    - [Responses](#responses)
    - [Rate limiting](#rate-limiting)
  - [Sample Resource Server (FastAPI)](#sample-resource-server-fastapi)
  - [Admin Console](#admin-console-1)
  - [Observability](#observability)
  - [Running Tests](#running-tests)
    - [Unit tests](#unit-tests)
    - [E2E tests](#e2e-tests)
  - [Local email testing (Mailpit)](#local-email-testing-mailpit)
  - [Known Limitations](#known-limitations)
  - [Contributing](#contributing)
  - [License](#license)

---

## Who it's for

SassyAuth is built for **solo founders and small teams shipping SaaS** who have decided that identity is one part of the stack they would rather own than rent.

The hosted identity products are good, and renting is often the right call — this is not an argument that they are bad. It is an argument that the decision is worth making deliberately, because of three things that are easy to discover late:

- **The price follows your growth.** Per-MAU and per-tenant pricing means the bill arrives precisely when the business starts working. The terms you sign up under are also not the terms you are guaranteed to keep; pricing pages get rewritten, free tiers get narrowed, and you find out after you are already dependent.
- **The features multitenant SaaS actually needs tend to sit a tier up.** Organisations, SSO, and role management are common upgrade triggers — which means the moment your product grows into B2B is the moment your identity bill changes shape.
- **Leaving is the expensive part.** Identity is among the hardest dependencies to migrate off: password hashes you may not be able to export, live sessions, social account links, and every service that trusts the current token issuer. The switching cost is what makes the pricing power real.

So SassyAuth is deliberately built around a different set of defaults:

- **Self-hosted, on your Postgres.** User records, credentials, and sessions stay in a database you control. Nothing leaves it.
- **Apache-2.0, no paid tier, no per-user pricing.** There is no upgrade path to unlock organisations or roles, because they are the data model.
- **Nothing proprietary in the contract.** Tokens are ordinary RS256 JWTs verified against a standard JWKS endpoint, and the metadata is RFC 8414. Anything that speaks OAuth 2.0 can consume them, and a resource server written against SassyAuth is not written against SassyAuth specifically.
- **Small enough to own.** A few thousand readable lines. Owning infrastructure only beats renting it if you can actually read and fix the thing you own.
- **Batteries included.** Login, 2FA, invitations, password reset, email OTP, org-scoped RBAC, and an admin console to run it all — so "own your identity layer" does not turn into a quarter of building screens.

**Be clear-eyed about the trade.** Self-hosting means you carry the operational and security burden that a vendor would otherwise carry for you: patching, uptime, key rotation, and the consequences of getting it wrong. That is the actual price, and it is not zero. It is also why the status below matters, and why the [Known Limitations](#known-limitations) list is kept honest rather than short.

## Permissions that reach the API, not just the UI

Users now expect software that is personalized and feature-rich, and agentic features raise that bar again. That expectation has a structural cost: products grow tiers, plans, and personas, and each one sees a different subset of the application. What began as "logged in or not" becomes a matrix of who may see which screen and who may call which endpoint.

Most of that complexity is usually handled twice — once in the frontend to decide what to render, and again in the backend to decide what to allow — from two different sources of truth that drift apart. The drift is rarely visible, because the UI hides the button that the API would have refused anyway. It becomes visible the first time something calls the API without going through the UI at all.

**Which is exactly what agents do.** When a copilot, a background worker, or an MCP client acts on a user's behalf, it holds their token and calls your endpoints directly. There is no screen to hide a control on. Permission checks that live only in the frontend stop being a weak layer and start being no layer.

SassyAuth carries the user's effective permissions in the token itself:

```json
{
  "sub": "UkLW",
  "aud": "qp31",
  "org": "Xm4T",
  "iss": "https://auth.example.com",
  "scope": "reports.read reports.export billing.read",
  "amr": ["ext"],
  "idp": "google"
}
```

(`sub`, `aud`, and `org` are Sqid public IDs; `iat` and `exp` omitted here for brevity.)

The token has two shapes depending on how the user signed in. Password
sign-in carries `amr: ["pwd"]` and no `idp` claim at all. Federated (social)
sign-in carries `amr: ["ext"]` plus `idp` set to `"google"`, `"microsoft"`, or
`"apple"` — `ext` is a naming convention, not an RFC 8176 registered value
(the registry has no value meaning "federated"), and the provider name is
kept out of `amr` and given its own `idp` claim so a resource server can match
`amr` against one bounded, provider-independent set of values. Either shape
gets `otp` and `mfa` appended to `amr` when the user also completed
SassyAuth's own TOTP (see [Two-Factor Authentication](#two-factor-authentication-2fa)).

One RS256 JWT, verified against a JWKS endpoint, answers both questions from the same source: your API rejects the call, and your UI hides the control, using the same `scope` claim. No second round-trip to an authorization service on every request, and no permission table duplicated into your frontend.

> **Where this is honest today:** `scope` currently carries every permission the user holds, not only those belonging to the token's audience app. It is a superset, so an API that checks for the exact permission names it owns is correct — but a UI that renders from the raw claim will show entries meant for other apps. See [Known Limitations](#known-limitations) for the detail and the intended fix.

> ### ⚠️ Project status
>
> **Experimental — not security-audited, and not recommended for production use
> without your own review.**
>
> SassyAuth handles authentication, sessions, and token issuance, where defects
> are costly. It is published as useful and instructive work, not as a hardened
> product: there is no 1.0, no stability guarantee, and no upgrade path promised
> between commits.
>
> [**Known Limitations**](#known-limitations) is kept current and lists the gaps
> we already know about — read it before evaluating. To report a vulnerability,
> see [SECURITY.md](SECURITY.md).

---

## Screenshots

The admin console (Next.js 15 + Tailwind + Radix), light and dark:

| Light | Dark |
|-------|------|
| ![Users list, light theme](screenshots/shadcn-reskin/01-users-light.png) | ![Users list, dark theme](screenshots/shadcn-reskin/04-users-dark.png) |

---

## Quick Start (Docker)

Nothing to install but Docker:

```bash
git clone https://github.com/rlondner/sassy-auth.git
cd sassy-auth
docker compose up
```

First run takes a few minutes (it installs dependencies and builds the workspace). It generates an RS256 key pair and a BetterAuth secret onto a named volume, brings up PostgreSQL, applies migrations, and seeds platform data.

When it settles, open <http://localhost:3001/login> and sign in as `s@sa.io` / `Pass@word1234`.

| | |
|---|---|
| Admin console | <http://localhost:3001/login> |
| Auth server | <https://localhost:3010> |
| API docs (Swagger UI) | <https://localhost:3010/api/docs> |
| API docs (ReDoc) | <https://localhost:3010/api/redoc> |
| Mailpit — invitation + reset emails | <http://localhost:8025> |

Uncomment `SEED_DEMO` in `docker-compose.yml` to also seed the app, org, roles, and users the [FastAPI sample resource server](#sample-resource-server-fastapi) expects.

To rotate the generated keys, or start completely clean:

```bash
docker compose down -v      # -v also drops the database and the signing keys
```

> **This is a preview image, not a deployment artifact.** It runs the dev
> servers, runs both apps in one container, and runs with `NODE_ENV` unset —
> which is load-bearing rather than lazy: the session cookie's `Secure` flag is
> set from `NODE_ENV === 'production'`, and browsers do not store a Secure
> cookie sent over plain `http://localhost`, so a "production" container served
> over http could not be signed into at all. For compiled production images,
> TLS termination, and Render/Neon deployment, see **[DEPLOYMENT.md](DEPLOYMENT.md)**.

## Deployment

For production deployment to Render with Neon Postgres — including custom domains
(`auth.milissai.com`, `auth-api.milissai.com`, `testapp.milissai.com`), a
[`render.yaml`](render.yaml) Blueprint, production Dockerfiles, and a local mock
layout on custom ports — see **[DEPLOYMENT.md](DEPLOYMENT.md)**.

Render is the live deployment. A manual, `workflow_dispatch`-only Cloud Run
alternative that deploys the same images alongside Render without touching DNS
is documented in **[docs/gcp-deployment.md](docs/gcp-deployment.md)**.

If the admin console and auth server live on sibling subdomains (the normal
case in production), set [`COOKIE_DOMAIN`](#cross-subdomain-cookies-required-for-live-deployments) —
without it, third-party sign-in loops forever between `/login` and
`/oauth/authorize`.

A parallel, manual-only Cloud Run deployment path also exists alongside
Render (same Neon database, same public domains — the cutover is a DNS
change, not a data migration); see
**[docs/gcp-deployment.md](docs/gcp-deployment.md)**. Render remains the
live deployment until that cutover happens by hand.

## Quick Start (Flox)

If you have [Flox](https://flox.dev) installed, this is the whole thing — it provisions Node.js, pnpm, PostgreSQL, Python, and uv, writes a `.env.local` with freshly generated RSA keys, migrates the database, and seeds platform data:

```bash
git clone https://github.com/rlondner/sassy-auth.git
cd sassy-auth
flox activate
pnpm install
pnpm dev
```

Then open <http://localhost:3001/login> and sign in as `s@sa.io` / `Pass@word1234` (local dev default — see the [warning below](#5-seed-platform-data)).

Without Flox, follow [Getting Started](#getting-started) instead.

**Mint your first token**, once an app and a user exist:

```bash
curl -X POST https://localhost:3010/api/token/direct/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"user@example.com","password":"s3cr3t","appId":"<appPublicId>"}'
```

```json
{ "access_token": "<RS256 JWT>", "token_type": "Bearer", "expires_in": 3600 }
```

Verify it in your resource server against `https://localhost:3010/api/token/jwks` — see [JWKS and Token Verification](#jwks-and-token-verification), or run the [FastAPI sample](#sample-resource-server-fastapi) for a complete working consumer.

---

## What SassyAuth is not

Knowing the boundaries up front will save you an afternoon:

- **Not a certified OpenID Connect provider.** It publishes RFC 8414 metadata and a `/.well-known/openid-configuration` discovery document, issues a signed `id_token` when the `openid` scope is granted, serves `/userinfo`, and supports RP-Initiated Logout (`end_session_endpoint`) — see [OIDC support](#oidc-support). There is no OIDC certification and no dynamic client registration. Consumers that don't need OIDC can keep reading identity from the JWT's `sub` / `org` / `aud` claims, or call `/api/me`.
- **No refresh tokens.** Access tokens live one hour and there is no refresh grant, no token introspection, and no revocation endpoint. Re-run the flow when a token expires.
- **No SAML, LDAP, or SCIM.** Social login is limited to the three providers this repo wires up (Google, Microsoft, Apple) — see [Social Sign-In](#social-sign-in).
- **Not horizontally scalable as shipped.** Rate limiting keeps its counters in process, so each pod enforces its own budget. See [Known Limitations](#known-limitations).
- **Not a user-facing identity product.** There is no end-user self-service portal beyond `/account/security`; the console is built for operators and tenant admins.
- **Not audited.** See the project-status callout above.

## How it compares

Rough orientation, not a benchmark — pick the one whose trade-offs you want:

| | Trade-off |
|---|---|
| **Keycloak / Ory** | Far more complete and battle-tested (full OIDC, federation, SAML). Also far more surface area to run and reason about. SassyAuth is a few thousand lines you can read in an afternoon. |
| **Auth0 / Clerk / WorkOS** | Hosted, supported, and someone else's operational problem — a real advantage, and worth paying for if identity is not where you want to spend your attention. The trade is cost that scales with your user count, multitenant features that commonly sit in higher tiers, and a migration you would rather not have to do later. SassyAuth is yours to host and yours to patch: no per-MAU pricing, no data leaving your database, and no tier gating organisations or roles. |
| **BetterAuth on its own** | BetterAuth is the session and credential layer *inside* SassyAuth. Use it directly for a single app. SassyAuth adds the multitenant model (apps ↔ orgs ↔ users), the permission/role system, RS256 JWT issuance for external resource servers, and the admin console on top. |

## The name

**Sassy** is a light pun on **SaaS** — as in SaaS Authentication and Authorization, which is what it is for. No deeper meaning, and no relation to anything else called Sassy.

---

## Prerequisites

- Node.js >= 24 (`.nvmrc` pins the exact version if you use nvm/fnm)
- pnpm >= 9
- PostgreSQL 14+

**Alternative: Flox (zero-config).** If you have [Flox](https://flox.dev) installed, run `flox activate` in the project root. It provisions Node.js, pnpm, PostgreSQL, Python, and uv automatically, generates `.env.local` with RSA keys and all required variables, runs database migrations, and seeds platform data. Skip to [step 6](#6-start-the-development-servers) after activation.

---

## Project Structure

Built as a Turborepo + pnpm monorepo. Two apps — `auth-server` (NestJS, port 3010) and `admin` (Next.js, port 3001) — plus a Python reference consumer, over three shared packages: `db` (Prisma), `types`, and `ui` (Tailwind + Radix design system).

<details>
<summary><strong>Full directory tree</strong></summary>

```
sassy-auth/
  apps/
    auth-server/             # NestJS (Express adapter) — main API (port 3010)
      src/
        auth/                # BetterAuth integration and guard
        token/               # JWT issuance: OAuth2 and direct login flows
        users/               # Users CRUD + role assignment
        invitations/         # Invitation issue / validate / accept
        orgs/                # Org CRUD
        roles/               # Role CRUD + permission assignment
        common/
          permissions/       # checkPermission helper
          middleware/        # RequestIdMiddleware
          logger/            # Winston + RequestLoggingMiddleware
          filters/           # SentryExceptionFilter, HttpExceptionFilter
          sqid/              # Sqid encoder service
        seed/                # Platform bootstrap script
        instrument.ts        # Sentry init (loaded BEFORE Nest bootstrap)
      test/                  # E2E tests
    admin/                   # Next.js 15 admin console (port 3001)
      app/
        login/               # /login page + Server Action
        accept-invite/       # /accept-invite token landing
        (admin)/             # Authenticated route group: /users, ...
        global-error.tsx     # Top-level error boundary (Sentry)
      components/            # admin-shell, user-create-drawer, ...
      lib/                   # api.ts (session-forwarding fetch wrappers)
      messages/              # i18n: en.json, fr.json
      sentry.{client,server,edge}.config.ts
      instrumentation.ts
      middleware.ts          # Edge auth gate
    resource-server-fastapi/  # Python/FastAPI reference resource server (port 8010)
      app/
        oauth/               # PKCE login flow + JWKS token verification
        api/                 # Protected API routes (/api/properties)
        web/                 # Public web routes
        templates/           # Jinja2 HTML templates
        static/              # CSS + JS
      tests/                 # pytest test suite
  packages/
    db/                      # Prisma schema, PrismaClient singleton, migrations
    types/                   # Shared TypeScript types (JWT payload, error codes, identifier detection)
    ui/                      # Shared design system: Button, Select, DataTable, Sheet, ...
  docs/                      # Design specs and plans
  designs/                   # Mockups
```

</details>

**Database tables:**

| Owner       | Tables                                                                                      |
|-------------|---------------------------------------------------------------------------------------------|
| BetterAuth  | `user`, `session`, `account`, `verification`                                                |
| SassyAuth   | `sa_app`, `sa_org`, `sa_user`, `sa_invitation`, `sa_permission`, `sa_role`, `sa_role_permission`, `sa_user_role`, `sa_user_permission`, `sa_oauth_code` |

`sa_user` links to BetterAuth's `user` table via the `betterAuthUserId` foreign key.

All external-facing IDs are Sqids (encoded from auto-increment integers). Database PKs are never exposed.

---

## Getting Started

### 1. Clone and install dependencies

```bash
git clone https://github.com/rlondner/sassy-auth.git
cd sassy-auth
pnpm install
```

### 2. Configure environment variables

The repo uses a **single `.env.local` at the repo root** (loaded by `dotenv-cli` for the Prisma scripts and by Next.js automatically). The `.env.example` file at the root is the source of truth.

```bash
cp .env.example .env.local
```

At minimum, set:

- `DATABASE_URL`
- `RSA_PRIVATE_KEY`, `RSA_PUBLIC_KEY` (see [RSA Key Pair Generation](#rsa-key-pair-generation))
- `BETTER_AUTH_SECRET` (32+ random chars)
- `BETTER_AUTH_URL` (e.g. `https://localhost:3010`)
- `ADMIN_URL` (e.g. `http://localhost:3001`) — used to build invitation URLs sent by the API
- `AUTH_SERVER_URL` (e.g. `https://localhost:3010`) — used by the admin Server Actions

See [Environment Variables](#environment-variables) for the full list.

### 3. Set up the database

Run migrations to create all tables:

```bash
pnpm --filter @sassy-auth/db db:migrate
```

### 4. Generate the Prisma client

```bash
pnpm --filter @sassy-auth/db db:generate
```

### 5. Seed platform data

```bash
pnpm --filter @sassy-auth/db db:seed
```

The seed script is idempotent — safe to run multiple times. It creates:

- The platform app (`isPlatform: true`, name "SassyAuth")
- The platform org (`isPlatform: true`, name "Platform")
- Platform permissions: `platform.orgs.manage`, `platform.apps.manage`, `platform.users.manage`, `platform.permissions.manage`, `platform.roles.manage`, `org.users.manage`, `org.roles.manage`
- System permissions (`isSystem: true`): `org.users.manage`, `org.roles.manage` — these bypass app-scope checks
- 5 platform admin users (`u@sa.io`, `o@sa.io`, `a@sa.io`, `p@sa.io`, `s@sa.io`), each with password `Pass@word1234`. `s@sa.io` is the super admin and is the recommended account for first sign-in.

> **The default password is for local development only.** It applies when
> `NODE_ENV` is `development` or `test`; anywhere else the seed refuses to run
> until you set `SEED_ADMIN_PASSWORD`. Never expose a deployment seeded with the
> default to a network you do not control.

**Optional — demo resource server data.** Set `SEED_DEMO=1` to additionally create a sample app (`resourceserver01`), an org (`Citadel`), 8 `rs.*` permissions, 2 roles, and 2 demo users (`m@cpm.io`, `i@cpm.io`) used by the [FastAPI sample resource server](apps/resource-server-fastapi/README.md).

**Optional — multi-tenant demo data.** Set `SEED_DEMO_MULTITENANT=1` to create a second sample app (`app01`) with two orgs (Acme, Globex), 3 users each, and org-scoped permissions (`contracts.read`, `contracts.create`, `org.users.manage`, `org.roles.manage`). Useful for testing the org-scoped admin experience.

### 6. Local HTTPS certificates (auth-server)

`apps/auth-server` serves dev over `https://localhost:3010` (to match
`BETTER_AUTH_URL` above) using a real TLS certificate rather than a
self-signed one Node trusts automatically. Generate one with
[mkcert](https://github.com/FiloSottile/mkcert):

```bash
# once per machine
mkcert -install

# from the repo root
mkdir -p apps/auth-server/secrets
mkcert -key-file apps/auth-server/secrets/localhost-key.pem \
       -cert-file apps/auth-server/secrets/localhost.pem \
       localhost 127.0.0.1 ::1
```

Both files are gitignored — never commit them. If they're absent,
`auth-server` logs a `[bug-0290]` warning and falls back to plain HTTP
instead of failing to start, but sign-in from the admin console expects
`https://localhost:3010`, so generate the certs before your first `pnpm
dev`.

`apps/admin`'s dev server is plain HTTP on `:3001` — it no longer
self-generates its own certificate (the `next dev --experimental-https`
flag was dropped once the Caddy proxy below took over that role).

`AUTH_SERVER_HTTPS` (`true`/`false`, optional) overrides whether
`auth-server` listens over TLS, independent of `NODE_ENV`. By default
the server serves HTTPS unless `NODE_ENV=production`; set this
explicitly when a `NODE_ENV=production` run still needs the dev TLS
listener (e.g. `pnpm start` behind the Caddy proxy below, which always
proxies over TLS). Render never sets this var, so real production
deploys are unaffected.

### 6b. Optional — Caddy proxy for prod-like hostnames (Windows only)

To exercise the app under the same hostnames used in production
(`auth.milissai.com` / `auth-api.milissai.com`) instead of `localhost`
ports, a root `Caddyfile` fronts both dev servers on `:443` under
`auth-dev.milissai.com` / `auth-api-dev.milissai.com`:

1. Install [Caddy](https://caddyserver.com/docs/install) and add these
   entries to your hosts file (`C:\Windows\System32\drivers\etc\hosts`):
   ```
   127.0.0.1 auth-dev.milissai.com
   127.0.0.1 auth-api-dev.milissai.com
   ```
2. `pnpm dev`'s `predev` hook (`scripts/start-caddy.ps1`) starts Caddy
   automatically, elevated (one UAC prompt per machine reboot — binding
   `:443` requires it), and is a no-op if Caddy is already running.

This step is **optional** — the mkcert-based `https://localhost:3010` /
`http://localhost:3001` setup above works on its own and is what CI and
this README's other examples assume. `pnpm dev`'s `predev` hook
(`scripts/predev.mjs`) only attempts to start Caddy on Windows, and does
nothing (rather than failing) on macOS/Linux or when the `caddy` binary
isn't on `PATH` — safe to leave alone if you don't want the prod-like
hostnames.

The `Caddyfile`'s `tls internal` uses Caddy's own local CA, separate from
the mkcert one above — Node doesn't trust it automatically. If you switch
any app's own env vars to the new hostnames, you'll also need to point
that process at Caddy's local root certificate via `NODE_EXTRA_CA_CERTS`
(passed through in `turbo.json`; run `caddy trust` to install it into
your system/browser trust store, or locate the root cert Caddy already
generated under its config directory).

### 7. Start the development servers

**All apps in parallel (recommended):**

```bash
pnpm dev          # turbo runs auth-server (3010) and admin (3001) together
```

**Or each app individually:**

```bash
pnpm --filter @sassy-auth/auth-server dev      # port 3010
pnpm --filter @sassy-auth/admin dev            # port 3001
```

Open <http://localhost:3001/login> to access the admin console.

> **This is dev mode, not a production rehearsal.** `pnpm dev` runs both apps
> with `NODE_ENV` unset (→ `development`), on plain HTTP ports that share the
> literal host `localhost` — so `COOKIE_DOMAIN`/`COOKIE_PREFIX` never come
> into play and the session cookie is never `Secure`, because browsers refuse
> a `Secure` cookie over plain `http://`. That's fine for day-to-day admin
> console/auth-server work, but it does **not** exercise the things that
> matter once a resource server is involved on its own domain: HTTPS,
> `Secure`/`__Secure-` cookies, and cross-subdomain cookie sharing are all
> load-bearing in a real deployment, not optional extras you can skip
> locally and expect to work the first time in production. To actually
> rehearse that — building the admin console with `NODE_ENV=production` (or
> `COOKIE_SECURE=true`) the way a real deploy does, running a resource
> server against it, and seeing the PKCE round-trip and cookie behavior for
> real — see [DEPLOYMENT.md §8, "Local mock deployment"](DEPLOYMENT.md#8-local-mock-deployment-custom-ports).

---

## RSA Key Pair Generation

SassyAuth signs JWTs with RS256. Generate a 2048-bit RSA key pair and base64-encode both keys for use in the environment variables:

```bash
node -e "const c=require('crypto');const {privateKey,publicKey}=c.generateKeyPairSync('rsa',{modulusLength:2048});console.log('RSA_PRIVATE_KEY='+Buffer.from(privateKey.export({type:'pkcs8',format:'pem'})).toString('base64'));console.log('RSA_PUBLIC_KEY='+Buffer.from(publicKey.export({type:'spki',format:'pem'})).toString('base64'))"
```

Copy the two output lines directly into your `.env.local` file.

---

## Environment Variables

### Required

| Variable              | Description                                                    |
|-----------------------|----------------------------------------------------------------|
| `DATABASE_URL`        | PostgreSQL connection string                                   |
| `RSA_PRIVATE_KEY`     | Base64-encoded PKCS8 PEM private key (for signing JWTs)        |
| `RSA_PUBLIC_KEY`      | Base64-encoded SPKI PEM public key (served via JWKS endpoint)  |
| `JWT_KEY_ID`          | `kid` written into every issued JWT header and the JWKS document. Resource servers use it to pick the right key from the JWKS. Rotate together with the RSA key pair. Default: `sassy-auth-1` |
| `BETTER_AUTH_SECRET`  | Random string, 32+ characters. Signs BetterAuth's session cookies and CSRF tokens — treat it like any other signing key (rotating it signs out every session; see [DEPLOYMENT.md §7](DEPLOYMENT.md#7-operational-notes)). |
| `BETTER_AUTH_URL`     | Base URL of the auth server, e.g. `https://localhost:3010`. Also used as the JWT `iss` claim and the OAuth/OIDC metadata issuer — resource servers verify against it, so it must exactly match what they expect. Must be `https://` (not `http://`) whenever the admin console and auth server live on different hosts/ports and you need the session cookie to survive — see [Cookie security](#cookie-security-node_env-cookie_secure-cookie_prefix-cookie_domain) below. |
| `NODE_ENV`            | Standard Node environment flag (`development` \| `test` \| `production`). Beyond the usual framework effects (API docs mount, Sentry sampling, rate-limit bypass in `test`), it's also the **default** source for whether BetterAuth cookies get the `Secure` flag / `__Secure-` prefix — see [Cookie security](#cookie-security-node_env-cookie_secure-cookie_prefix-cookie_domain). `pnpm dev` leaves it unset (→ `development`); CI/e2e sets it to `test`; a production deploy sets it to `production`. |
| `TRUSTED_ORIGINS`     | Comma-separated list of origins allowed by BetterAuth CSRF. Default: `http://localhost:3001` |
| `SASSY_AUTH_ALLOW_INSECURE_APP_URLS` | Dev only. Set to `true` to allow registering apps whose `url` or `callbackUrl` uses `http` or a localhost/loopback host. Any other value (or unset) requires `https` with a public host. Default: unset (secure) |
| `SEED_ADMIN_PASSWORD` | Password given to every account created by the seed scripts. Falls back to `E2E_ADMIN_PASSWORD`, then to the documented dev default `Pass@word1234`. **Required when `NODE_ENV` is anything other than `development` or `test`** — the seed throws rather than provision admins with a publicly known password. |

<details>
<summary><strong>Admin console, observability, and social provider variables</strong></summary>

### Admin console

| Variable              | Description                                                                                |
|-----------------------|--------------------------------------------------------------------------------------------|
| `ADMIN_URL`           | Public URL of the admin console, used by the API to build invitation links. Default: `http://localhost:3001` |
| `AUTH_SERVER_URL`     | URL of the auth server, used by both the admin's Server Actions and (via social sign-in redirects) the browser. Default: `https://localhost:3010`      |
| `NEXT_PUBLIC_AUTH_SERVER_URL` | Same origin as `AUTH_SERVER_URL`, but readable from CLIENT COMPONENT code — the `NEXT_PUBLIC_` prefix is required for Next.js to inline it into the browser bundle (a plain server-only var like `AUTH_SERVER_URL` is always `undefined` there). Used by the accept-invite and reset-password forms, which call the auth server directly from the browser. Default: `http://localhost:3000` |
| `LOGIN_NEXT_ALLOWED_ORIGINS` | Comma-separated origins allowed by `/login?next=` redirect validation (in addition to `AUTH_SERVER_URL`). Default: empty |
| `SEED_DEMO`          | Set to `1` to seed demo data for the FastAPI resource server during `db:seed`. Default: unset |
| `SEED_DEMO_MULTITENANT` | Set to `1` to seed multi-tenant demo data (app01 + Acme/Globex orgs) during `db:seed`. Default: unset |
| `NEXT_PUBLIC_ADMIN_CONTACT_EMAIL` | Optional. Email address shown on the admin `/oauth-error` page's "Contact administrator" mailto. Leave unset to hide the link. The `NEXT_PUBLIC_` prefix is required so Next.js inlines it into the client bundle. |
| `PLATFORM_REQUIRE_2FA` | Set to exactly `true` to require 2FA for all platform operators. See [Two-Factor Authentication](#two-factor-authentication-2fa). Default: unset |
| `TWO_FACTOR_TRUST_DAYS` | System-wide default for the "trust this device" cookie lifetime and the 2FA re-prompt threshold, in days. Falls back to 14 if unset, empty, zero, negative, or not an integer. An individual app can override this via its `twoFactorTrustDays` field. |
| `TWO_FACTOR_PROMPT_ENABLED` | System-wide default for whether the optional "Secure your account" 2FA setup interstitial is shown at all, independent of the re-prompt interval. Falls back to `true` if unset, empty, or not exactly `false`/`0` (case-insensitive). An individual app can override this via its `twoFactorPromptEnabled` field. |

### Rate limiting (optional)

Two NestJS throttler buckets (`@nestjs/throttler`), applied globally, keyed per-client-IP. `default` covers every route that doesn't opt into a tighter bucket; `auth` covers the endpoints where brute-forcing a credential, code, or token is the risk (currently `POST /api/token/direct/login` and `GET /api/token/oauth/authorize`). Both buckets are forced to a 10,000/min limit when `NODE_ENV=test` so the e2e suite doesn't trip them. Like `REGISTER_RATE_LIMIT` below, these counters are in-process — a multi-instance deployment needs a shared store (Redis, etc.) for consistent enforcement across pods. Unlike `REGISTER_RATE_LIMIT`, `0` here does **not** mean unlimited: unset, blank, zero, negative, or non-numeric values all fall back to the hardcoded default, so misconfiguration fails toward "still rate-limited," not "wide open."

| Variable                | Description                                                              | Default |
|--------------------------|--------------------------------------------------------------------------|---------|
| `DEFAULT_RATE_LIMIT`     | Max requests per IP per window for the `default` bucket.                 | `120`   |
| `DEFAULT_RATE_WINDOW_MS` | Window length in milliseconds for `DEFAULT_RATE_LIMIT`.                  | `60000` (1 min) |
| `AUTH_RATE_LIMIT`        | Max requests per IP per window for the `auth` bucket.                    | `10`    |
| `AUTH_RATE_WINDOW_MS`    | Window length in milliseconds for `AUTH_RATE_LIMIT`.                     | `60000` (1 min) |

See also [Self-serve Registration rate limiting](#rate-limiting) for the separate, differently-defaulted `REGISTER_RATE_LIMIT`/`REGISTER_RATE_WINDOW_MS` pair that guards `POST /api/register`.

### 2FA lockout (optional)

Guards the session-less TOTP check behind `POST /api/token/direct/login` (`apps/auth-server/src/auth/verify-user-totp.ts`): after too many wrong codes in a row for a given account, further attempts are rejected outright — without touching the stored secret — until the lockout expires. This is per-account, not per-IP, and sits alongside (not instead of) the `auth` rate-limit bucket above.

| Variable                         | Description                                                         | Default            |
|-----------------------------------|----------------------------------------------------------------------|---------------------|
| `TWO_FACTOR_MAX_FAILED_ATTEMPTS` | Consecutive wrong codes before the account is locked out.            | `5`                 |
| `TWO_FACTOR_LOCKOUT_MS`          | Lockout duration in milliseconds once the threshold above is hit.    | `900000` (15 min)   |

### Cookie security (`NODE_ENV`, `COOKIE_SECURE`, `COOKIE_PREFIX`, `COOKIE_DOMAIN`)

BetterAuth issues two cookies that matter here — the session cookie, and (when 2FA is involved) the two-factor-challenge and trust-device cookies. Four env vars jointly decide their name and attributes, and **both `apps/auth-server` and `apps/admin` must agree on all four** or sign-in breaks in one of two ways: either a sign-in that "succeeds" upstream but never actually logs the admin console in (the two sides disagree on the cookie's *name*), or a cookie the browser silently refuses to store at all (the two sides disagree on whether it needs `https`).

| Variable | Decides | Default |
|----------|---------|---------|
| `NODE_ENV` | The **fallback** source for whether cookies get the `Secure` flag and `__Secure-` name prefix (RFC 6265bis), when `COOKIE_SECURE` is unset. `=== 'production'` → secure/prefixed; anything else → not. | — |
| `COOKIE_SECURE` | Explicit `true`/`false` override for the same decision, read by `auth-server` (`advanced.useSecureCookies`) and `admin` (`isSecureCookieEnv()` in `@sassy-auth/types`). Takes precedence over the `NODE_ENV` fallback when set. | *(unset — falls back to `NODE_ENV`)* |
| `COOKIE_DOMAIN` | Parent domain shared by the admin console and this auth server when they're deployed on sibling subdomains (e.g. `.example.com` for `auth.example.com` + `auth-api.example.com`). Enables BetterAuth's `crossSubDomainCookies` so the session cookie set at sign-in carries a `Domain` attribute and is sent by the browser to both origins. | *(unset)* |
| `COOKIE_PREFIX` | Overrides BetterAuth's default cookie name prefix (`better-auth`). Both this server (`advanced.cookiePrefix`) and the admin console (`getBetterAuthCookieName` in `@sassy-auth/types`) read the same env var and must agree. Only needed when two separate deployments (e.g. staging and production) are forced to share the same `COOKIE_DOMAIN` — see below. | *(unset — uses `better-auth`)* |

**Why `COOKIE_SECURE` exists, not just `NODE_ENV`.** `apps/auth-server` is plain NestJS — it reads `process.env.NODE_ENV` live, on every request. `apps/admin` is Next.js, and `next build` bakes every `process.env.NODE_ENV` reference in the compiled output into the literal string `'production'` for *any* non-dev build — **regardless of what `NODE_ENV` was actually set to during that build**, and regardless of what it's set to later when `next start` runs. So if you build the admin console without `NODE_ENV=production` and then run it with `NODE_ENV=production`, the admin's cookie-naming check is already permanently baked to `true` from the build, which happens to still agree here — but if `auth-server` and the admin console's *build step* ever see different `NODE_ENV` values (CI's e2e job once did exactly this: the admin build used `NODE_ENV=test` as intended, but that still compiles to `__Secure-` cookies in admin's bundle while auth-server correctly used the unprefixed name at runtime — see [the CI fix](.github/workflows/e2e.yml)), sign-in silently breaks. `COOKIE_SECURE` sidesteps all of this: it's a plain env var Next.js never inlines, so admin reads it live at runtime exactly like auth-server does. Leave it unset for a normal single-`NODE_ENV`-per-environment setup; set it explicitly (the same value on both services) whenever you build and run the admin console under different `NODE_ENV` values, or want cookie security decided independently of `NODE_ENV` — see [DEPLOYMENT.md §8.4](DEPLOYMENT.md#84-start-the-auth-server-port-3100) for the local production-like mock, where this comes up directly.

**`COOKIE_DOMAIN`.** Without it, BetterAuth issues a host-only session cookie, scoped to whichever origin sets it (the admin console). That's invisible in local dev, where the admin console and auth server both run on the literal host `localhost` (differing only by port — cookies aren't port-scoped). It breaks the moment they're deployed to two different subdomains in production: a resource server's `/oauth/authorize` redirect hits the auth server directly in the browser, finds no session cookie, and bounces to the admin console's `/login`. That page's own session check is a server-to-server fetch — unaffected by the missing cookie domain — so it thinks the user is signed in and redirects straight back to `/oauth/authorize`, producing an infinite redirect loop until the client is throttled. Set `COOKIE_DOMAIN` to the shared parent domain on the auth server for any live deployment where the admin console and auth server are on sibling subdomains — see [DEPLOYMENT.md](DEPLOYMENT.md#4-environment-variable-reference-production).

**`COOKIE_PREFIX`.** If two deployments end up with the same `COOKIE_DOMAIN`, set a distinct `COOKIE_PREFIX` on each (bug-0293). This project's own staging and production environments are an example: `auth-staging.example.com`/`auth-api-staging.example.com` don't share a narrower suffix than `.example.com` either, so staging is forced onto the exact same `COOKIE_DOMAIN` as production. Without a distinct prefix, both environments would write an identically-named session cookie to the same `Domain`/`Path` — whichever environment a browser visited most recently would silently overwrite the other's cookie in the shared cookie jar. `render.staging.yaml` sets `COOKIE_PREFIX=sassy-staging`; production leaves it unset so existing production sessions aren't invalidated by the change.

**Where to set these.** All four live in the **root `.env.local`** (see [Configure environment variables](#2-configure-environment-variables)) — `apps/auth-server` and `apps/admin` both read it, and in production both services' env groups in `render.yaml`/`render.staging.yaml` set identical values for whichever of these four they define. `apps/resource-server-fastapi` never reads any of them — it only consumes JWTs and never sees a BetterAuth cookie.

### Password policy (optional)

Global password complexity policy applied to every self-serve signup, accept-invitation, and forgot-password reset. Any `SaApp` can fully override this via the admin console's app edit drawer (Password Policy section). Defaults below reproduce the policy that was hardcoded prior to this becoming configurable.

| Variable                        | Description                              | Default |
|----------------------------------|-------------------------------------------|---------|
| `PASSWORD_MIN_LENGTH`            | Minimum password length                   | `12`    |
| `PASSWORD_REQUIRE_UPPERCASE`     | Require at least one uppercase letter     | `true`  |
| `PASSWORD_REQUIRE_LOWERCASE`     | Require at least one lowercase letter     | `true`  |
| `PASSWORD_REQUIRE_NUMBER`        | Require at least one number               | `true`  |
| `PASSWORD_REQUIRE_SPECIAL`       | Require at least one special character    | `false` |
| `PASSWORD_MIN_NUMBERS`           | Minimum count of numeric characters       | `1`     |
| `PASSWORD_MIN_SPECIAL`           | Minimum count of special characters       | `0`     |

### Legal consent — Privacy Policy / Terms / GDPR (optional)

Per-app, opt-in gate requiring a user to accept a Privacy Policy, Terms and
Conditions, and/or a GDPR-specific disclosure before signing up or signing
in. Configure `privacyPolicyUrl` / `termsUrl` / `gdprUrl` on a `SaApp` from
the admin console's app edit drawer — independently of one another (none,
one, two, or all three). There is no env var to enable this; it is entirely
per-app configuration, and an app with all three URLs unset shows no
consent step at all.

When any document is configured, self-serve signup and **every other way a
user becomes authenticated against that app** — existing accounts, admin-
provisioned invites, password/OTP/TOTP/backup-code login, and social
sign-in — redirect to `/login/consent` until every currently-required
document has been accepted. Acceptance is recorded per `(user, app,
document)` with a timestamp and the exact URL accepted, so it survives the
app later changing a document's URL (no forced re-consent). Deliberately
out of scope: re-checking an already-active session, and gating the M2M
`POST /api/token/direct/login` grant.

| Variable | Description | Default |
|----------|--------------|---------|
| `GEOIP_DB_PATH` | Optional. Path to a local MaxMind GeoLite2-Country `.mmdb` file, used only to decide whether the GDPR checkbox additionally applies (EU/EEA, UK, Switzerland). Free download from a MaxMind account. If unset, or the file can't be read, GDPR consent is required unconditionally for any app with a `gdprUrl` configured (fails closed, never silently skips the check). | *(unset)* |

**Leave `GEOIP_DB_PATH` unset for now — see bug-0292
([BUGS_2026-09-28.md](docs/history/bugs/BUGS_2026-09-28.md#bug-0292)).**
The client IP this check resolves against is only accurate for social
sign-in, which the browser hits directly; self-serve signup and
password/OTP/TOTP/backup-code login are proxied server-side through the
admin console, so today the lookup would see the admin server's egress
address instead of the end user's. Configuring it right now would make the
GDPR check *less* accurate, not more — it stays correct (if imprecise)
only while unset.

### Signup captcha (optional)

Cloudflare Turnstile widget shown on the admin console's `/signup` page. `TURNSTILE_SECRET_KEY` is verified server-side only and never exposed to the browser; leaving it unset fails every signup captcha check closed (`POST /api/register` always rejects with `422`).

| Variable                          | Description |
|-------------------------------------|--------------|
| `TURNSTILE_SECRET_KEY`              | Secret key for verifying `/signup`'s captcha, auth-server only. For local dev/test/CI, use Cloudflare's documented always-pass test secret key: `1x0000000000000000000000000000000AA` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`    | Public site key for the admin `/signup` Turnstile widget — inlined into the client bundle by the `NEXT_PUBLIC_` prefix, safe to expose. For local dev/test/CI, use Cloudflare's documented always-pass test site key: `1x00000000000000000000AA` (paired with `TURNSTILE_SECRET_KEY` above) |

### Observability (optional)

Leave blank to disable. See [Observability](#observability) for behavior.

| Variable                    | Side  | Description                                                          |
|-----------------------------|-------|----------------------------------------------------------------------|
| `SENTRY_DSN`                | auth  | Sentry DSN for `auth-server` (server-side)                           |
| `SENTRY_ENVIRONMENT`        | both  | Override environment name (defaults to `NODE_ENV`)                   |
| `LOG_LEVEL`                 | auth  | `debug` \| `info` \| `warn` \| `error` (default: debug in dev, info in prod) |
| `NEXT_PUBLIC_SENTRY_DSN`    | admin | Sentry DSN for the admin browser bundle                              |
| `SENTRY_AUTH_TOKEN`         | admin | Build-time auth token for source-map upload                          |
| `SENTRY_ORG`                | admin | Sentry organization slug (build-time only)                           |
| `SENTRY_PROJECT`            | admin | Sentry project slug (build-time only)                                |
| `OTEL_SERVICE_NAME`         | auth, admin | Per-service override for the OpenTelemetry service name (each app has a sensible default) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | auth, admin | Base Datadog OTLP URL (e.g. `https://otlp.datadoghq.com`). Unset disables all Datadog export (traces, metrics, logs) |
| `OTEL_EXPORTER_OTLP_HEADERS` | auth, admin | Datadog auth header, e.g. `dd-api-key=...` |
| `OTEL_EXPORTER_OTLP_LOGS_PROTOCOL` | auth, admin | Log export protocol, e.g. `http/protobuf` |
| `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` | auth | Set to `delta` — Datadog's OTLP intake silently drops cumulative Sums/Histograms |
| `SENTRY_DSN_RESOURCE_SERVER` | RS sample | Sentry DSN for `apps/resource-server-fastapi` (its own `.env`, not the root one). Leave blank to disable. |

### Email (optional)

Transport is chosen by priority: `RESEND_API_KEY` > `EMAIL_SMTP_HOST` > console. With everything blank the auth-server logs outgoing mail instead of sending it — the default for dev and CI. See [Local email testing (Mailpit)](#local-email-testing-mailpit).

| Variable            | Description                                                             |
|----------------------|--------------------------------------------------------------------------|
| `EMAIL_FROM`         | `From` address on outgoing mail. Default: `no-reply@sassy-auth.local`   |
| `RESEND_API_KEY`     | Resend API key. Production HTTP transport; takes precedence over SMTP when set |
| `EMAIL_SMTP_HOST`     | SMTP host, e.g. `localhost` for local Mailpit                            |
| `EMAIL_SMTP_PORT`     | SMTP port, e.g. `1025` for local Mailpit                                 |
| `EMAIL_SMTP_SECURE`   | `true` to use implicit TLS. Default: `false`                             |
| `EMAIL_SMTP_USER`     | SMTP auth username, if required by the provider                          |
| `EMAIL_SMTP_PASS`     | SMTP auth password, if required by the provider                          |
| `EMAIL_VERIFICATION_EXPIRES_IN_SECONDS` | Lifetime of the signup email-verification OTP/link. Default: `3600` (1 hour) |

### Test credentials (optional)

Only needed to run the E2E suites; irrelevant to normal app usage.

| Variable            | Description                                              |
|----------------------|------------------------------------------------------------|
| `E2E_ADMIN_EMAIL`    | Super-admin email the Playwright/Jest E2E suites sign in as. Default: `s@sa.io` |
| `E2E_ADMIN_PASSWORD` | Password for that account, and the fallback source for `SEED_ADMIN_PASSWORD`. Default: `Pass@word1234` |

### Social providers (optional)

Omit the vars for any provider you do not want to enable — a provider is only
registered when every one of its required vars is set. Full setup steps
(provider console configuration, redirect URIs, Apple's paid-membership and
domain-verification requirements) are in
[`docs/social-auth-setup.md`](docs/social-auth-setup.md). See also
[Social Sign-In](#social-sign-in) for the invite-only behavior these
credentials gate.

| Variable                     | Description                |
|------------------------------|----------------------------|
| `GOOGLE_CLIENT_ID`           | Google OAuth client ID     |
| `GOOGLE_CLIENT_SECRET`       | Google OAuth client secret |
| `MICROSOFT_CLIENT_ID`        | Microsoft (Entra ID) OAuth client ID |
| `MICROSOFT_CLIENT_SECRET`    | Microsoft (Entra ID) OAuth client secret |
| `MICROSOFT_TENANT_ID`        | Optional. Pins Microsoft sign-in to a single Entra directory instead of `common`. See [`docs/social-auth-setup.md`](docs/social-auth-setup.md) for why this matters for email verification. |
| `APPLE_CLIENT_ID`            | Apple Services ID (Apple's OAuth `client_id` — not the App ID) |
| `APPLE_TEAM_ID`               | Apple Developer Team ID    |
| `APPLE_KEY_ID`                | Key ID of the Sign in with Apple `.p8` key |
| `APPLE_PRIVATE_KEY`           | Contents of the `.p8` private key. There is no `APPLE_CLIENT_SECRET`: Apple's client secret is a short-lived JWT generated at runtime from these three vars, not a static value. |
| `E2E_STUB_IDP_URL`            | **Non-production only.** URL of the stub OIDC provider used by the e2e suite. Only registers when `NODE_ENV` is exactly `test` or `development` — never set this in production, the stub is a full authentication bypass if reachable. |
| `SQIDS_ALPHABET`             | Custom alphabet for Sqids encoding; leave blank for default |

</details>

---

## Auth Flows

### Flow A: OAuth2 Authorization Code with PKCE (S256)

Use this flow for third-party or external resource servers that redirect users to SassyAuth for login. PKCE is **required** — only the `S256` method is accepted, and the server rejects authorize requests that arrive without a code challenge.

**Step 1 — Generate a PKCE verifier and challenge (client-side)**

```javascript
const crypto = require('crypto');

const verifier = crypto.randomBytes(64).toString('base64url'); // 43-128 chars
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
// Keep `verifier` server-side. Send `challenge` on the authorize call.
```

**Step 2 — Redirect the user to the authorization endpoint**

```
GET /api/token/oauth/authorize
  ?client_id=<appPublicId>
  &redirect_uri=<uri>
  &code_challenge=<S256 challenge>
  &code_challenge_method=S256
  &state=<state>
```

The user authenticates using any method BetterAuth supports: email/password, magic link, email OTP, or a configured social provider (Google, Microsoft, Apple).

**Step 3 — Receive the authorization code**

After successful authentication, SassyAuth validates that the user's org is associated with the requested app and that the `redirect_uri` is allowed for that app, then redirects to:

```
<redirect_uri>?code=<code>&state=<state>
```

How the `redirect_uri` is validated depends on whether the app has any registered `login`-kind redirect URIs (`SaAppRedirectUri` table):

- **Default (no `login` URI registered for the app):** the `redirect_uri` must share an origin (scheme + host + port) with the app's registered `url`. Any path under that origin is accepted. This is the pre-OIDC behavior, preserved so existing apps keep working unchanged.
- **One or more `login` URIs registered:** the `redirect_uri` must exactly match one of them (scheme + host + port + path + query). A single trailing-slash difference in the path is tolerated; everything else must match byte-for-byte.
- **Custom (mobile/native) schemes:** a registered redirect URI may use a non-http(s) scheme for mobile/native apps, provided the scheme is reverse-domain notation (e.g. `com.example.app://auth`, per RFC 8252 §7.1) rather than a bare word. Any redirect to a custom-scheme URI requires a PKCE `code_challenge` at `/authorize` — the confidential-client exemption from PKCE does not apply to a custom-scheme redirect, even for an app that also has a client secret.

A `redirect_uri` that doesn't satisfy the applicable rule returns `400 invalid_redirect_uri`. Note that registering an app whose `url` or a registered redirect URI uses `http` or a `localhost`/loopback host requires the auth server to run with `SASSY_AUTH_ALLOW_INSECURE_APP_URLS=true`; by default both must be `https` with a public host (see [Environment Variables](#environment-variables)).

**Step 4 — Exchange the code + verifier for a JWT**

```bash
curl -X POST https://localhost:3010/api/token/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "code": "<authorization-code>",
    "client_id": "<appPublicId>",
    "code_verifier": "<verifier>",
    "redirect_uri": "<redirect_uri>"
  }'
```

Response:

```json
{
  "access_token": "<RS256 JWT>",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

> **Note:** The `redirect_uri` sent here must match the one validated at the authorize step — by origin against the app's `url`, or exactly against the app's `callbackUrl` when one is configured.

Authorization codes are single-use and stored in the database (`SaOauthCode` table). The verifier must match the challenge sent in Step 2 byte-for-byte after S256 hashing.

### Flow B: Direct Login

Use this flow for first-party apps and management UIs that collect credentials directly without a browser redirect.

```bash
curl -X POST https://localhost:3010/api/token/direct/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "user@example.com",
    "password": "s3cr3t",
    "appId": "<appPublicId>"
  }'
```

The `identifier` field is auto-detected and accepts:

- Email address — `user@example.com`
- Phone number — `+15551234567`
- Username — `johndoe`

The password is validated against the scrypt hash stored by BetterAuth (format `<saltHex>:<hashHex>`). No BetterAuth session is created; only a JWT is returned.

Response:

```json
{
  "access_token": "<RS256 JWT>",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

### Flow C: Invite + Accept

An admin (or platform operator) creates a user and emails them an invitation URL. The user clicks through, sets a password, and is activated.

```text
POST /api/users                 → admin creates user; response includes inviteUrl
GET  /api/invitations/:token    → admin console reads invite to render the welcome screen
POST /api/invitations/:token    → user submits password; creates BetterAuth account, marks invitation used
POST /api/users/:id/resend-invitation  → admin reissues invitation for a pending user
```

Invitations expire after 7 days. See `apps/auth-server/src/invitations/` and `apps/admin/app/accept-invite/`.

### OIDC support

SassyAuth layers a minimal OpenID Connect surface on top of Flow A. It is not a certified OIDC provider (see [What SassyAuth is not](#what-sassyauth-is-not)), but the pieces below interoperate with a standard OIDC relying-party library.

**Discovery.** `GET /.well-known/openid-configuration` (served at the host root, not under `/api`) returns the standard OIDC discovery document — `issuer`, `authorization_endpoint`, `token_endpoint`, `userinfo_endpoint`, `jwks_uri`, `end_session_endpoint`, and the supported scopes/claims/algorithms. An RFC 8414 OAuth-only variant (without `end_session_endpoint`, which is OIDC-specific) is also served at `/.well-known/oauth-authorization-server` for clients that only need the OAuth subset.

**RP-Initiated Logout.** `GET /api/token/oauth/logout` always terminates the SassyAuth session first, unconditionally — a failed or missing hint never leaves the caller signed in. It then redirects: to `${ADMIN_URL}/logged-out` by default, or to the caller-supplied `post_logout_redirect_uri` only when `id_token_hint` verifies and names an app (`aud`) that has that exact URI registered (`assertPostLogoutRedirectUriAllowed`) — otherwise it silently falls back to `/logged-out` rather than treating an unvalidated redirect target as an open redirect. An optional `state` is echoed back as a query param on the redirect target.

```
GET /api/token/oauth/logout?id_token_hint=<id_token>&post_logout_redirect_uri=<registered-uri>&state=<opaque>
```

**`id_token` issuance.** Include `openid` in the `scope` parameter at the authorize step (`&scope=openid+profile+email`) and the token response includes a signed `id_token` alongside the access token:

```
GET /api/token/oauth/authorize?...&scope=openid+profile+email&nonce=<client-generated-nonce>
```

```json
{
  "access_token": "<RS256 JWT>",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "openid profile email",
  "id_token": "<RS256 JWT>"
}
```

The `id_token` is RS256-signed with the same key as the access token and JWKS doc, and includes `sub`, `aud`, `iss`, `org`, `auth_time`, `amr`, `at_hash`, and — only when granted — `name`/`given_name`/`family_name` (from `profile`) and `email`/`email_verified` (from `email`). If a `nonce` was sent at the authorize step, it is echoed back in the `id_token`; **the relying party is responsible for validating it** (compare the returned `nonce` against the one it generated and stored before redirecting) — this server carries `nonce` through the flow but does not validate it itself, per the OIDC Core spec.

**`/userinfo`.** `GET /api/token/oauth/userinfo` with `Authorization: Bearer <access_token>` returns the same scope-gated identity claims as the `id_token`, derived from the presented token's own `scope` claim — it can never return more than the token was granted:

```bash
curl https://localhost:3010/api/token/oauth/userinfo \
  -H "Authorization: Bearer <access_token>"
```

```json
{ "sub": "<userPublicId>", "email": "user@example.com", "email_verified": true }
```

Every response always includes:

| Claim    | Description                                                                 |
| -------- | ----------------------------------------------------------------------------- |
| `sub`    | The user's public ID, taken from the access token's own `sub` claim.          |
| `status` | The user's current account status (e.g. `active`), read fresh from the database on every call — not cached in the token. |

Before returning anything, the endpoint re-checks the user in the database and rejects with `401 invalid_grant` if the account is `inactive` or no longer exists — even if the access token itself hasn't expired yet.

The rest of the claims are gated by the scopes granted at authorize time (`&scope=...`), mirrored from the same `buildScopedClaims` logic used for `id_token` issuance:

| Scope granted | Additional claims returned                                    |
| -------------- | --------------------------------------------------------------- |
| `profile`      | `name`, `given_name`, `family_name`                            |
| `email`        | `email`, `email_verified`                                       |
| neither        | none — response is just `{ sub, status }`                       |

Requesting `profile` and `email` together returns all five extra claims in one call.

---

## JWKS and Token Verification

Resource servers must never trust JWTs blindly. Verify the signature using the public key served from SassyAuth's JWKS endpoint.

**Fetch the JWKS document:**

```bash
curl https://localhost:3010/api/token/jwks
```

```json
{
  "keys": [
    {
      "kty": "RSA",
      "use": "sig",
      "alg": "RS256",
      "kid": "...",
      "n": "...",
      "e": "AQAB"
    }
  ]
}
```

**JWT header:**

| Field          | Description                                        |
|----------------|----------------------------------------------------|
| `alg`          | `RS256`                                            |
| `typ`          | `JWT`                                              |
| `kid`          | Matches the `kid` of the key in the JWKS document. Controlled by `JWT_KEY_ID`. |

**JWT payload structure:**

| Claim          | Description                                                                   |
|----------------|-------------------------------------------------------------------------------|
| `sub`          | User public ID (Sqid)                                                         |
| `aud`          | App public ID (Sqid)                                                          |
| `org`          | Org public ID (Sqid)                                                          |
| `iss`          | Value of `BETTER_AUTH_URL` at issuance time                                   |
| `scope`        | Space-separated list of effective permission names (OAuth 2.0 `scope` claim)  |
| `amr`          | Authentication methods — see [2FA](#two-factor-authentication-2fa)             |
| `idp`          | Identity provider for a federated sign-in — `google`, `microsoft`, or `apple`. Present only when `amr` includes `ext`; absent for password sign-in. See [Social Sign-In](#social-sign-in). |
| `iat`          | Issued at (Unix timestamp)                                                    |
| `exp`          | Expiry — 1 hour after issuance                                                |

**Example verification in Node.js:**

```javascript
const jwksClient = require('jwks-rsa');
const jwt = require('jsonwebtoken');

const client = jwksClient({
  jwksUri: 'https://localhost:3010/api/token/jwks',
});

function getKey(header, callback) {
  client.getSigningKey(header.kid, (err, key) => {
    callback(err, key?.getPublicKey());
  });
}

jwt.verify(
  token,
  getKey,
  {
    algorithms: ['RS256'],
    issuer: process.env.BETTER_AUTH_URL,
    audience: '<your-app-publicId>',
  },
  (err, decoded) => {
    if (err) throw err;
    // decoded.sub   — user public ID
    // decoded.aud   — app public ID
    // decoded.org   — org public ID
    // decoded.scope — space-separated permission names, e.g. "rs.properties.read rs.inspections.read"
    const scopes = new Set(String(decoded.scope ?? '').split(' '));
    if (!scopes.has('rs.properties.read')) throw new Error('insufficient_scope');
  },
);
```

A Python/FastAPI example using `pyjwt[crypto]` and `PyJWKClient` is in [`apps/resource-server-fastapi/`](apps/resource-server-fastapi/README.md).

Cache the JWKS document locally and refresh it only when you encounter a `kid` you do not recognise. Do not fetch it on every request.

> ⚠️ Read the [`scope` claim limitation](#known-limitations) before you write authorization logic against it: today it lists *every* permission the user holds, not only those belonging to the token's audience.

---

## Two-Factor Authentication (2FA)

SassyAuth supports optional two-factor authentication on a per-app basis. Users can enable 2FA for their account via the admin console (`/account/security`), and each application can require it for its users.

**Per-app enforcement:** Non-platform apps can set the `requireTwoFactor` flag when creating or editing an app in the admin console. When enabled, users must complete a 2FA challenge (TOTP) during login to that app.

**Platform app enforcement:** The platform admin app (immutable via UI) requires 2FA via the `PLATFORM_REQUIRE_2FA` environment variable. Set it to exactly `"true"` to enforce 2FA for all platform operators. If enforcement locks you out, use the admin "Reset 2FA" action to recover.

**JWT authentication methods:** When a JWT is issued, it includes an `amr` (Authentication Methods) claim:

- `["pwd"]` — password authentication only (2FA not satisfied)
- `["pwd","otp","mfa"]` — password + TOTP one-time password (2FA satisfied)

Resource servers can inspect the `amr` claim to gate sensitive operations.

**Brute-force lockout:** the non-interactive TOTP check behind `POST /api/token/direct/login` locks an account out for `TWO_FACTOR_LOCKOUT_MS` (default 15 min) after `TWO_FACTOR_MAX_FAILED_ATTEMPTS` (default 5) consecutive wrong codes — see [2FA lockout](#2fa-lockout-optional) above.

---

## Social Sign-In

Users can sign in with Google, Microsoft, or Apple in addition to a password.
Setup steps (provider console configuration, env vars) are in
[`docs/social-auth-setup.md`](docs/social-auth-setup.md); this section covers
the behavior.

**Invite-only by default — a signup method only for JIT-eligible apps.**
Social sign-in only ever *links* to an existing, active `SaUser` unless the
app has both `defaultOrgId` and `defaultRoleId` configured, in which case an
unrecognised identity is provisioned into that default org/role instead of
being refused. For an app without that configuration, a user must already
have been provisioned (by an admin, or via an accepted invitation) before
their first "Sign in with Google/Microsoft/Apple" click will work, and an
unrecognised identity is refused with no `User`, `SaUser`, or org row created
as a side effect. First sign-in matches on `(providerId, sub)` if a link
already exists, and otherwise on an email address the provider asserts is
verified. Domain-claimed orgs (an org auto-admitting users whose email domain
matches) remain out of scope — see [Known Limitations](#known-limitations).
See
[`docs/superpowers/specs/2026-10-30-social-jit-signup-design.md`](docs/superpowers/specs/2026-10-30-social-jit-signup-design.md)
for the just-in-time signup design.

**Credentials are deployment-global.** One `clientId`/`clientSecret` pair per
provider is configured for the whole deployment via environment variables;
individual apps opt a configured provider's button in or out, but cannot
bring their own OAuth client. See
[`docs/social-auth-setup.md`](docs/social-auth-setup.md).

**Token contract.** A federated sign-in's JWT carries `amr: ["ext"]` and an
`idp` claim naming the provider (`"google"` | `"microsoft"` | `"apple"`);
`otp`/`mfa` are appended to `amr` exactly as with password sign-in when the
user also completes SassyAuth's own TOTP. See
[JWKS and Token Verification](#jwks-and-token-verification) for the full
claim table. Social sign-in never satisfies or bypasses an app's
`requireTwoFactor` setting — a federated user with a 2FA-required app still
has to enroll in and complete SassyAuth's own TOTP.

**Two things worth knowing before you rely on this:**

- A user whose `SaUser` exists but is not `active` gets a bare `403` response
  instead of the friendly `/oauth-error` page. BetterAuth's session-creation
  gate freezes the response status before the hook that would redirect to
  `/oauth-error` can run. The refusal is still recorded in the audit trail
  (`SaAuditEvent`); only the user-facing presentation is affected.
- Apple's "Hide My Email" relay addresses (`@privaterelay.appleid.com`) *are*
  detected — via Apple's own `is_private_email` claim, not domain
  pattern-matching — and the user is shown a specific message telling them to
  choose "Share My Email" on Apple's consent screen instead. This works
  correctly; it is not a limitation.

**Provider discovery.** `GET /api/social-providers?client_id=<appPublicId>`
returns the list of provider buttons that app's login page should render.
It is public and unauthenticated by design — it discloses only which buttons
to show, never credentials — and returns an empty list (not a 404) for an
unknown `client_id`, so it cannot be used to enumerate registered apps.

---

## Activation Webhook

A SaApp can register a URL to be notified, server-to-server, the moment one of its users' accounts becomes `active` — instead of polling `/userinfo` or `/api/me` to find out.

**Why a relying party would want this.** Say a SaaS product provisions a tenant workspace, seeds default data, and sends a "you're in" email once a customer's account is usable — but signup redirects the user back immediately while the account is still `pending`/`unverified` (see [Known Limitations](#known-limitations) for that design elsewhere in the flow), and email verification can complete minutes or days later, from a link the resource server never sees. Without a signal, the resource server either provisions too early (before the account is real) or has to poll on a timer. The activation webhook removes the guesswork: SassyAuth calls the resource server's endpoint exactly once, right when the transition to `active` happens — from *any* path that causes it (email verification, invitation acceptance, or an admin re-activating the account) — and the resource server reacts from there (finish provisioning, send the welcome email, unlock the trial).

**Configuring it.** Set a webhook URL and a signing secret on the app, either in the admin console (`/apps` → edit an app → **Webhook URL** / **Webhook secret**) or via the API:

```bash
curl -X PATCH https://localhost:3010/api/apps/<appPublicId> \
  -H "Content-Type: application/json" \
  -H "Cookie: <admin session>" \
  -d '{
    "activationWebhookUrl": "https://app.example.com/webhooks/sassy-auth",
    "activationWebhookSecret": "a-random-secret-at-least-16-chars"
  }'
```

Both fields must be set together, or both cleared — a URL with no secret (or vice versa) is rejected with `400`, since an unsigned webhook has no way to be verified. The secret is stored in plaintext (not hashed), because the server needs it back to *sign* outgoing requests, not to verify an incoming credential; treat it as sensitive. `GET`/list responses on `/api/apps` never return the secret itself — only `hasActivationWebhookSecret: true|false` — so the admin console can show whether one is configured without ever displaying it again after it's set.

**Delivery.** When a `SaUser` transitions to `active`, SassyAuth POSTs:

```json
POST <activationWebhookUrl>
Content-Type: application/json
X-Sassy-Signature: sha256=<hex hmac>

{
  "event": "account.activated",
  "userId": "<SaUser.publicId>",
  "appPublicId": "<SaApp.publicId>",
  "activatedAt": "2026-09-15T12:34:56.000Z"
}
```

`X-Sassy-Signature` is an HMAC-SHA256 of the raw JSON body, keyed with `activationWebhookSecret` — the same shape as Stripe's or GitHub's webhook signing, so existing verification libraries and patterns apply. Verify it in Node with a constant-time comparison:

```javascript
const crypto = require('crypto');

function isValidSassyWebhook(rawBody, signatureHeader, secret) {
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const provided = (signatureHeader || '').replace(/^sha256=/, '');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(provided, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
```

> Always compute the HMAC over the **raw** request body, before any JSON parsing/re-serialization — re-stringifying a parsed object can reorder keys or change whitespace and silently break the signature check.

**What to expect operationally:**

- **5-second timeout, one retry.** A single retry on a network error or a `5xx` response; a `4xx` is treated as a permanent failure and is not retried. There is no further backoff and no delivery queue — a webhook endpoint that is down when the event fires simply misses it.
- **Redirects are not followed.** An `activationWebhookUrl` that responds with a redirect fails the delivery rather than being followed, so a signed request can't be silently re-sent somewhere else (e.g. an internal address) by a compromised or misconfigured endpoint.
- **Fire-and-forget, never blocks activation.** Delivery success or failure has no effect on the activation itself — it always commits — and every outcome (delivered, failed, or no-op because no `activationWebhookUrl` is configured) is written to the `SaAuditEvent` table for later inspection, not held anywhere retriable.
- **Idempotent trigger, not idempotent delivery.** The status transition itself only fires once (re-activating an already-`active` user is a no-op), but because there's no delivery ledger, treat `userId` + `event` as a natural dedupe key on your side if you care about exactly-once processing across retries.
- **Scope.** One URL and one secret per app, and `account.activated` is the only event today — no per-app multiple endpoints/subscriptions and no deactivation or other status-change events. See [Known Limitations](#known-limitations).

---

## Activation Email Branding

A SaApp can override the subject, message, and `From` name/address of the email sent to confirm a new sign-up's email address, instead of using SassyAuth's default copy.

**Configuring it.** Set `activationEmailOverride` on the app, either in the admin console (`/apps` → edit an app → **Activation email**) or via the API:

```bash
curl -X PATCH https://localhost:3010/api/apps/<appPublicId> \
  -H "Content-Type: application/json" \
  -H "Cookie: <admin session>" \
  -d '{
    "activationEmailOverride": {
      "fromName": "Vibecast",
      "fromAddress": "no-reply@vibecast.io",
      "subject": "Confirm your {{appName}} account, {{firstName}}!",
      "message": "Welcome to {{appName}}! Click below to confirm your address."
    }
  }'
```

Every field is optional and independently defaulted — an omitted field falls back to the platform default for that field. Send `null` to clear the override entirely back to defaults. `fromAddress` must be on a domain verified with your email provider (e.g. Resend), or sends will silently fail.

**Placeholders.** `subject` and `message` support literal `{{token}}` substitution — no conditionals or loops:

| Placeholder | Value |
|---|---|
| `{{firstName}}` | The recipient's first name |
| `{{appName}}` | The app's name |
| `{{activationUrl}}` | The email-verification link |

A token not present in the above list (a typo, or one not yet supported) is left untouched in the rendered output rather than silently stripped, so a mistake is visible instead of hidden. `message` is rendered above a system-generated "Confirm your email address" button that always links to the real verification URL — the button itself is not customizable, so `{{activationUrl}}` in `message` is only useful if you want to also show the raw link as text.

---

## API Reference

The endpoints you will use from a resource server:

| Method | Path                                          | Description                                      |
|--------|-----------------------------------------------|--------------------------------------------------|
| GET    | `/.well-known/oauth-authorization-server`     | RFC 8414 OAuth AS metadata (issuer, endpoints, supported methods) |
| GET    | `/api/token/jwks`                             | JWKS document with RS256 public key              |
| GET    | `/api/token/oauth/authorize`                  | OAuth2 authorization — initiates login flow      |
| POST   | `/api/token/oauth/token`                      | Exchange authorization code for JWT              |
| GET    | `/api/token/oauth/logout`                     | OIDC RP-Initiated Logout — terminates the session and redirects ([details](#oidc-support)) |
| POST   | `/api/token/direct/login`                     | Direct credential login — returns JWT            |
| GET    | `/api/me`                                     | Caller's profile: org, app context, effective permissions |
| POST   | `/api/register`                               | **Self-serve signup** — atomically create org + user + org↔app association ([details](#self-serve-registration-post-apiregister)) |
| GET    | `/api/social-providers`                       | **Public.** Which social sign-in buttons an app's login page should render ([details](#social-sign-in)) |
| PUT    | `/api/social-providers/{clientId}`            | Set an app's enabled social providers (`platform.apps.manage`)  |
| ALL    | `/api/auth/*`                                 | BetterAuth: sign-up, sign-in, magic link, OTP, social login |

<details>
<summary><strong>Full management API (users, orgs, apps, roles, permissions, invitations)</strong></summary>

| Method | Path                                          | Description                                      |
|--------|-----------------------------------------------|--------------------------------------------------|
| GET    | `/api/users`                                  | List users (filter by `orgId`, `appId`)          |
| GET    | `/api/users/:id`                              | Get user                                         |
| POST   | `/api/users`                                  | Create user + invitation                         |
| PATCH  | `/api/users/:id`                              | Update user                                      |
| DELETE | `/api/users/:id`                              | Delete user                                      |
| GET    | `/api/users/:id/roles`                        | List user's roles                                |
| PUT    | `/api/users/:id/roles`                        | Set-replace all roles (atomic swap)              |
| POST   | `/api/users/:id/roles`                        | Assign role                                      |
| DELETE | `/api/users/:id/roles/:roleId`                | Remove role                                      |
| GET    | `/api/users/:id/direct-permissions`           | List user's direct permission assignments        |
| PUT    | `/api/users/:id/direct-permissions`           | Set-replace all direct permissions (atomic swap) |
| GET    | `/api/users/:id/effective-permissions`        | Computed permissions (roles ∪ direct)            |
| POST   | `/api/users/:id/resend-invitation`            | Re-issue invitation for a pending user           |
| GET    | `/api/invitations/:token`                     | Validate an invitation (returns user info + `expired`) |
| POST   | `/api/invitations/:token`                     | Accept invitation (sets password, creates Account, activates user) |
| GET    | `/api/orgs`                                   | List orgs (filter by `appId`)                    |
| GET    | `/api/orgs/:id`                               | Get org                                          |
| POST   | `/api/orgs`                                   | Create org                                       |
| PATCH  | `/api/orgs/:id`                               | Update org                                       |
| DELETE | `/api/orgs/:id`                               | Delete org                                       |
| GET    | `/api/apps`                                   | List apps (filter by `orgId`)                    |
| GET    | `/api/apps/:id`                               | Get app                                          |
| POST   | `/api/apps`                                   | Create app                                       |
| PATCH  | `/api/apps/:id`                               | Update app                                       |
| DELETE | `/api/apps/:id`                               | Delete app                                       |
| GET    | `/api/roles`                                  | List roles (filter by `appId`)                   |
| GET    | `/api/roles/:id`                              | Get role (includes permissions, user count)       |
| POST   | `/api/roles`                                  | Create role with permission IDs                  |
| PATCH  | `/api/roles/:id`                              | Update role name/description/permissions         |
| DELETE | `/api/roles/:id`                              | Delete role (blocked if users assigned)          |
| GET    | `/api/permissions`                            | List permissions (filter by `appId`, search `q`) |
| GET    | `/api/permissions/:id`                        | Get permission (includes role/user detail)       |
| POST   | `/api/permissions`                            | Create permission                                |
| PATCH  | `/api/permissions/:id`                        | Update permission name/description               |
| DELETE | `/api/permissions/:id`                        | Delete permission (blocked if roles/users assigned) |

</details>

BetterAuth mounts on Express before NestJS and intercepts all `/api/auth/*` routes directly. NestJS handles all other routes.

### API documentation

Generated automatically from Nest controllers/DTOs (`@nestjs/swagger`) merged with BetterAuth's own OpenAPI schema — see `apps/auth-server/src/docs/openapi.ts`. Nothing to run manually; it's built at server boot, from whatever routes/DTOs exist at that moment. Only mounted when `NODE_ENV !== 'production'` (bug-0153) — not reachable in prod deploys.

| | |
|---|---|
| Swagger UI (interactive, sign in and try endpoints live) | `/api/docs` |
| ReDoc (read-focused reference, grouped by Authentication vs Management API) | `/api/redoc` |
| Raw spec — JSON | `/api/docs-json` |
| Raw spec — YAML | `/api/docs-yaml` |

All four read the same enriched document, so `x-logo`/`x-tagGroups` and every route/schema are identical everywhere.

A separate, hand-updated snapshot for offline/static viewing lives in `docs/api/` (`openapi.yaml` + a standalone Swagger UI `index.html`) — not auto-generated, regenerate by hand from `/api/docs-yaml` when it goes stale.

---

## Self-serve Registration (`POST /api/register`)

A public endpoint for resource-server-driven customer signup. It atomically creates an org, a BetterAuth user, and the org↔app association in a single transaction.

### Request

```json
POST /api/register
Content-Type: application/json

{
  "email":       "user@example.com",
  "password":    "s3cr3tP@ss",
  "companyName": "Acme Corp",
  "appPublicId": "<sa_app.publicId>"
}
```

| Field         | Type   | Rules                    |
|---------------|--------|--------------------------|
| `email`       | string | valid email              |
| `password`    | string | min 8 characters         |
| `companyName` | string | min 1 character          |
| `appPublicId` | string | must match an existing app |

### Responses

| Status | Meaning                                     |
|--------|---------------------------------------------|
| `201`  | `{ "ok": true }` — org + user created       |
| `400`  | Validation error (missing/invalid fields)   |
| `404`  | Unknown `appPublicId`                       |
| `409`  | Email already registered                    |
| `429`  | Rate limit exceeded (see below)             |

### Rate limiting

The endpoint is guarded by an in-memory per-IP fixed-window rate limiter. Configure it via env vars:

| Variable                 | Description                                                              | Default      |
|--------------------------|--------------------------------------------------------------------------|--------------|
| `REGISTER_RATE_LIMIT`    | Max requests per IP per window. `0` or unset = unlimited (dev/trusted)  | `10`         |
| `REGISTER_RATE_WINDOW_MS`| Window length in milliseconds                                            | `3600000` (1 h) |

> **Multi-instance note:** the rate-limit store is in-process. In a horizontally-scaled deployment (multiple pods / workers), each instance maintains its own counter. For consistent enforcement across pods, replace the in-memory store with a shared backend such as Redis.

---

## Sample Resource Server (FastAPI)

A runnable Python/FastAPI sample lives at [`apps/resource-server-fastapi/`](apps/resource-server-fastapi/README.md). It demonstrates the full Flow A (PKCE) round-trip from a non-Node consumer: starting the authorize redirect, exchanging the code, verifying the JWT against the JWKS endpoint, and scope-gating a protected endpoint.

The sample relies on the `SEED_DEMO=1` data (`resourceserver01` app, `Citadel` org, demo users `m@cpm.io` / `i@cpm.io`). The RS app's own README walks through both the seed-driven setup and a manual admin-UI alternative for users who want to provision everything from scratch.

**Prerequisites:** Python 3.11+, pip or uv.

```bash
cd apps/resource-server-fastapi
python -m venv .venv && source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -e ".[dev]"
cp .env.example .env
# Edit .env — set SASSY_CLIENT_ID to the app's publicId from the seed
uvicorn app.main:app --port 8010 --reload
```

| Variable              | Description                                                   |
|-----------------------|---------------------------------------------------------------|
| `AUTH_SERVER_URL`     | SassyAuth base URL (default `https://localhost:3010`)          |
| `ADMIN_URL`           | Admin console URL for login redirect (default `http://localhost:3001`) |
| `SASSY_CLIENT_ID`     | `sa_app.publicId` for this resource server (from seed output) |
| `RS_BASE_URL`         | Public URL of this server (e.g. `http://localhost:8010`)      |
| `REDIRECT_URI`        | OAuth callback URL (e.g. `http://localhost:8010/auth/callback`) |

Routes:

- `/` — landing page with login button
- `/auth/login` — initiates PKCE flow → redirects to SassyAuth
- `/auth/callback` — receives authorization code, exchanges for JWT
- `/api/properties` — protected endpoint; requires Bearer token with `rs.properties.read` scope

Run its test suite with `pytest`.

---

## Admin Console

The admin console is a Next.js 15 app at `apps/admin/` listening on **port 3001**.

```bash
pnpm --filter @sassy-auth/admin dev
```

Routes:

- `/login` — credential login (proxies BetterAuth via Server Action)
- `/accept-invite?token=...` — invitation landing
- `/oauth-error` — OAuth error page (shown when the authorize flow fails; optionally links to `NEXT_PUBLIC_ADMIN_CONTACT_EMAIL`)
- `/users` — users management (TanStack Table, view/edit/create drawers)
- `/orgs` — org management
- `/apps` — app management, including per-app 2FA policy, redirect URIs, default org/role, social providers, and the [activation webhook](#activation-webhook) URL/secret
- `/roles` — role management with inline permission assignment
- `/permissions` — permission management with role/user detail view
- `/account/security` — per-user 2FA enrolment

All CRUD operations (create, update, delete) show success toast notifications via [Sonner](https://sonner.emilkowal.dev/). The `<Toaster />` is mounted in the root layout and respects the user's light/dark theme preference.

i18n is wired with `next-intl` (locales: `en`, `fr`). Strings live in `apps/admin/messages/`. The active locale is detected from the `Accept-Language` header and can be overridden via the `LocaleSwitcher` in the shell.

The admin console talks to `auth-server` via `AUTH_SERVER_URL` (default `https://localhost:3010`). All API calls forward the BetterAuth session cookie via the helpers in `apps/admin/lib/api.ts`.

The login page supports a `next=<url>` query parameter for post-login redirect (e.g., from a resource server's OAuth flow). URLs are validated against an allowlist (`AUTH_SERVER_URL` + `LOGIN_NEXT_ALLOWED_ORIGINS` env var) to prevent open redirects.

---

## Observability

Both apps integrate **Winston** (structured logging) and **Sentry** (error tracking). To enable Sentry, set the `SENTRY_*` env vars (see [Observability env vars](#environment-variables)). With `SENTRY_DSN` blank, both apps skip Sentry init and continue running.

<details>
<summary><strong>How it is wired</strong></summary>

**Auth server (`apps/auth-server`):**

- `instrument.ts` initializes Sentry **before** Nest bootstraps so OTel auto-instrumentation can attach.
- `LoggerService` wraps Winston with NestJS's `LoggerService` interface; console transport in all envs; dev adds a file transport.
- `RequestIdMiddleware` propagates or generates `X-Request-Id` per request.
- `RequestLoggingMiddleware` emits one structured line per request: method, URL, status, duration, request-id.
- `SentryExceptionFilter` forwards 5xx errors to Sentry; 4xx are logged but not reported.

**Admin (`apps/admin`):**

- `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` — runtime SDK setup.
- `instrumentation.ts` — Next.js instrumentation hook.
- `app/global-error.tsx` — top-level error boundary that calls `Sentry.captureException`.
- `app/(admin)/error.tsx` — admin route group error boundary.
- Breadcrumbs are added on login attempts (success/failure) and on critical admin actions.

</details>

> ⚠️ **Known issue (bug-0002):** invitation tokens currently appear verbatim in `RequestLoggingMiddleware` log lines (they are path segments). Do not point a production log shipper at this code until the request-URL scrubber is in place. See `BUGs.md`.

> ⚠️ **Known issue (bug-0004):** plaintext emails are sent to Sentry via `Sentry.setUser({ email })` and to Winston in the `User created` log. Strip / hash before any GDPR-bound deployment.

---

## Running Tests

### Unit tests

```bash
pnpm test                                       # all packages (turbo)
pnpm --filter @sassy-auth/auth-server test
pnpm --filter @sassy-auth/admin test
pnpm --filter @sassy-auth/ui test
```

Unit test files live alongside source files as `*.spec.ts` / `*.test.tsx` and run with Jest. The BetterAuth node adapter and `uuid` are mocked in `apps/auth-server/src/__mocks__/`.

### E2E tests

**Auth-server E2E (Jest + Supertest):**

```bash
pnpm --filter @sassy-auth/auth-server test:e2e
```

Tests are in `apps/auth-server/test/` using the Jest config at `test/jest-e2e.json`. They require a running database.

**Admin E2E (Playwright):**

```bash
# Requires both servers running (pnpm dev in another terminal)
pnpm --filter @sassy-auth/admin-e2e test:e2e

# Headed mode (see the browser)
pnpm --filter @sassy-auth/admin-e2e test:e2e:headed

# Interactive UI mode
pnpm --filter @sassy-auth/admin-e2e test:e2e:ui
```

Tests are in `apps/admin-e2e/tests/`. In CI, the Playwright config automatically starts both servers. Locally, start `pnpm dev` first. See `apps/admin-e2e/README.md` for details.

**Shortcuts (root `Makefile`):** `make migrate` / `make migrate-deploy` wrap the `db:migrate` / `db:migrate:deploy` scripts above, and `make e2e-tests` wraps the admin E2E command. Assumes the stack is already running and seeded — see the sequence above or `apps/admin-e2e/README.md`.

---

## Local email testing (Mailpit)

By default the auth-server uses a **console** email transport (logs the message, sends nothing) — no setup needed for dev or CI.

To view real emails locally, run [Mailpit](https://mailpit.axllent.org/):

```bash
docker compose -f docker-compose.dev.yml up -d
```

Then in `.env.local` set:

```bash
EMAIL_SMTP_HOST=localhost
EMAIL_SMTP_PORT=1025
```

Sent emails appear at <http://localhost:8025>. For production, set `RESEND_API_KEY` instead (takes precedence over SMTP).

---

## Known Limitations

The following items are deferred to later sub-projects and are not yet production-ready. See [`docs/history/`](docs/history/) for the full bug catalog, daily follow-up lists, and the design docs behind each feature.

**JWT `scope` claim lists every permission the user holds, not just the ones for the app the token was issued to.**

When a token is issued, `resolvePermissions()` collects the union of every permission the user has — from all their roles and all their direct grants — with no filter on which app those permissions belong to. That union becomes the `scope` claim, even though `aud` is set to the single app that requested the token.

So a token minted for app A also spells out what the user can do in app B, app C, and — for a platform admin — every `platform.*` capability they hold.

<details>
<summary><strong>Why this matters, and what limits the blast radius</strong></summary>

The impact is *disclosure*, not privilege escalation. A JWT is signed, not encrypted: anyone who holds one can base64-decode it and read the claim. That includes the operator of the resource server the token was sent to, plus anywhere the token subsequently lands — logs, browser storage, proxies, error reports. If app B is run by a different team or a third party, this hands them an inventory of that user's access everywhere else.

Two things limit the blast radius today, and it is worth being precise about them rather than assuming the worst:

- `aud` is set to the requesting app's `publicId`, and a resource server that validates it (the [sample FastAPI server](apps/resource-server-fastapi/README.md) does) will reject a token minted for someone else.
- Permission names are globally unique (`name String @unique` on `SaPermission`), so two apps cannot both define `reports.read`. A resource server checking for *its own* permission names cannot be fooled into matching a grant that belongs to another app.

The residual risk is a resource server that decides on patterns rather than exact names — `scope.includes('admin')`, or anything keying off the `platform.` prefix — since those will match entries the app has no business acting on. Nothing in this repository authorizes off this claim: the management API resolves permissions from the database against the caller's session.

There is also a plain size cost. A platform super admin's token carries every permission in the system, and that travels on every request to the resource server.

</details>

**If you are writing a resource server against SassyAuth today:** validate `aud`, and match on exact permission names you own. Do not treat the presence of an entry as proof it was granted for you.

The fix is to filter by the requesting app when resolving permissions, so `scope` describes only what the audience can act on. Tracked as **bug-0157**.

<details>
<summary><strong>Other known gaps (redirect URIs, PKCE validation, rate limiting, CI, search, user deletion)</strong></summary>

**`redirect_uri` validation granularity.**
By default `redirect_uri` is validated against the app's registered `url` origin (scheme + host + port), and any path under that origin is accepted. Apps that need tighter control can now set an optional `callbackUrl` on the `SaApp` row, which forces an exact `redirect_uri` match (trailing-slash tolerant). A full allowlist of multiple distinct redirect paths per app is still not supported. Partially addresses **bug-0047**.

**PKCE `code_verifier` format not validated.**
The `code_verifier` field is checked for presence but not for RFC 7636 format (43-128 chars of unreserved characters). Tracked as **bug-0041**.

**Rate limiting uses in-memory store.**
Authentication endpoints are rate-limited via `@nestjs/throttler` (10 requests/min/IP on auth endpoints, 10 requests/hour/IP on registration). BetterAuth's routes are mounted on Express ahead of NestJS, so the Nest guard never sees them; they are covered separately by the Express-level limiter in `apps/auth-server/src/auth/auth-rate-limit.ts` (same 10/min/IP budget, credential-bearing paths only — `get-session` and `sign-out` are exempt). See **bug-0232**. Both limiters keep counters in-process, so in a horizontally-scaled deployment each instance maintains its own. For consistent enforcement across pods, replace both with a shared Redis backend.

**CI — no lint, single-package typecheck.**
A GitHub Actions E2E workflow (`.github/workflows/e2e.yml`) runs Playwright tests on PR and push to `master`. It also gates on `pnpm --filter @sassy-auth/auth-server build` (see bug-0092), but lint and per-package typecheck across the rest of the workspace are not yet wired.

**No production container image.**
The [Docker quickstart](#quick-start-docker) is an evaluation preview: dev servers, both apps in one container, `NODE_ENV` unset so the session cookie works over plain http. There is no hardened image, no published image on a registry, and no Helm chart or deployment manifest. Deploying this seriously means building your own image from compiled output (`pnpm build`) and terminating TLS in front of it.

**`deleteUser` does not remove BetterAuth identity.**
Deleting a user only removes the `SaUser` row — the BetterAuth `User`, `Account`, and `Session` rows persist. The user's email remains permanently consumed and active sessions continue working. Tracked as **bug-0151**.

**LIKE wildcard characters not escaped in search.**
The `q` parameter across all list endpoints does not escape `%` and `_` wildcards in LIKE queries. Users can inject LIKE patterns. Tracked as **bug-0188**.

**Social sign-in is invite-only except for apps configured for just-in-time signup.**
Google/Microsoft/Apple sign-in only links to an existing, active `SaUser`, unless the app has both `defaultOrgId` and `defaultRoleId` set, in which case an unrecognised identity is provisioned into that default org/role on first sign-in instead of being refused. For an app without that configuration, a user who has not been provisioned by an admin or an invitation cannot get in via a social button, no matter how legitimate their identity. Domain-claimed orgs (an org auto-admitting users whose email matches a verified domain) remain deliberately deferred. See [`docs/social-auth-setup.md`](docs/social-auth-setup.md), [`docs/superpowers/specs/2026-10-30-social-jit-signup-design.md`](docs/superpowers/specs/2026-10-30-social-jit-signup-design.md), and the [Social Sign-In](#social-sign-in) section.

**Social provider credentials are deployment-global, not per-app.**
Each of Google/Microsoft/Apple has one `clientId`/`clientSecret` pair for the whole deployment. Individual apps can opt a configured provider in or out, but cannot register their own OAuth client. Per-app credentials (with the encryption-at-rest and key-rotation work that requires) are deferred; the data model is shaped to add them later.

**Apple sign-in is documented but not covered by automated tests.**
Apple rejects `localhost` return URLs and uses a `form_post` callback, so it cannot be exercised locally or in CI — only Google and Microsoft (plus a stub OIDC provider) are covered by the e2e suite. Apple's integration is implemented and its setup is documented in [`docs/social-auth-setup.md`](docs/social-auth-setup.md), but validating it requires manual testing against a real, publicly reachable HTTPS deployment.

**GDPR geo-detection is only accurate for social sign-in.**
The optional `GEOIP_DB_PATH` lookup that decides whether a signup/login needs to show the GDPR checkbox resolves the client IP via `trust proxy: 1`, which sees the real browser address only when the browser hits the auth server directly (social sign-in). Self-serve signup and password/OTP/TOTP/backup-code login are proxied server-side through the admin console, so today that lookup would see the admin server's own egress address instead. Mitigated by leaving `GEOIP_DB_PATH` unset (fails closed — GDPR always required when an app configures it); see [Legal consent](#legal-consent--privacy-policy--terms--gdpr-optional) above. Tracked as **bug-0292**.

</details>

---

## Contributing

Contributions are welcome — the items under [Known Limitations](#known-limitations) are the most useful place to start, since the reasoning is already written down.

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, testing, and scope, and please open an issue before starting anything large. Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).

**Found a security vulnerability?** Please report it privately — see [SECURITY.md](SECURITY.md).

## License

[Apache License 2.0](LICENSE).
