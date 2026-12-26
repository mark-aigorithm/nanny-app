# NannyApp — CLAUDE.md

Authoritative reference for this codebase. Keep this file accurate and up-to-date.

---

## Architecture Overview

NannyApp is a two-sided marketplace connecting parents with nannies.

```
┌─────────────────────────────────────────────────────────┐
│                     Mobile App (Expo)                   │
│  Parent: map → nanny profile → book → track → review    │
│  Nanny:  receive requests → confirm → navigate → earn   │
└────────────────────────┬────────────────────────────────┘
                         │ HTTPS (Firebase JWT)
                         ▼
┌─────────────────────────────────────────────────────────┐
│             Backend API (Express + TypeScript)           │
│  Vercel │ REST │ Zod validation │ Prisma ORM             │
└──────┬───────┴──────────────────────┬───────────────────┘
       │                              │
  PostgreSQL                  Firebase
  (Neon, PostGIS)             (Auth, FCM push, Storage for
                               profile photos and ID documents)
```

This is what runs today. Planned, not running yet: AWS hosting (`infra/README.md`), Redis,
Firestore live tracking, and SQS + Lambda jobs.

---

## Tech Stack & Decisions

| Layer | Technology | Why |
|---|---|---|
| Mobile | Expo (React Native) | Managed workflow, OTA updates, single codebase for iOS + Android |
| Backend | Express + TypeScript | Lightweight, widely understood, easy to deploy on Fargate |
| Database | PostgreSQL + PostGIS | Relational integrity + native geospatial for radius nanny search |
| ORM | Prisma | Type-safe queries, auto-generated client, migration management |
| Cache / Rate limit (planned) | Redis (ElastiCache) | Fast session data, Redis-backed rate limiter, short-lived cache |
| Auth | Firebase Auth | Handles OAuth, email/password, phone auth, JWT out of the box |
| Realtime | Firestore | Live nanny location tracking without managing WebSocket infra |
| Push | Firebase Cloud Messaging | Cross-platform push, integrates naturally with Firebase Auth |
| Storage | Firebase Storage | The apps upload directly, authorised by Firebase Auth; S3 + CloudFront is a possible later move |
| Hosting | Vercel; ECS Express Mode on Fargate planned | Always-on containers with no servers to patch, so background jobs can run |
| Async jobs (planned) | Lambda + SQS | Decouple notification delivery from request path |
| IaC | Terraform (`infra/`, not applied yet) | One tool for AWS and anything outside it |
| CI/CD | GitHub Actions + Vercel Git deploys | Actions checks PRs, Vercel deploys on merge; AWS releases will use `infra/scripts/deploy.sh` |
| Monorepo | pnpm workspaces + Turborepo | Fast installs, intelligent task caching |
| Validation | Zod | Single source of truth for types (inferred from schema) |

### Why shared Zod schemas?
Types are defined **once** in `packages/shared` as Zod schemas and inferred into TypeScript types.
Both backend (Zod validation middleware) and mobile (form validation, API response typing)
consume the same package. This eliminates type drift between client and server.

---

## Monorepo Structure

```
nanny-app/
├── apps/
│   ├── mobile/              # Expo React Native app (see apps/mobile/CLAUDE.md)
│   └── backend/             # Node.js Express API (see apps/backend/CLAUDE.md)
├── packages/
│   ├── shared/              # Zod schemas + inferred TS types (shared by all)
│   └── config/              # ESLint, TypeScript, Prettier shared configs
├── infra/                   # Terraform for AWS (see infra/README.md)
├── .github/workflows/       # ci.yml, deploy-backend.yml, infra.yml
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

### Package dependency rules
```
mobile  →  @nanny-app/shared
backend →  @nanny-app/shared
infra   →  (no internal deps)
config  →  (no internal deps — only dev tooling)
```

Circular deps are **forbidden**. `shared` and `config` must never depend on `mobile` or `backend`.

---

## Shared Coding Conventions

### TypeScript
- **Strict mode always** — `strict: true`, `noImplicitAny: true`, `noUncheckedIndexedAccess: true`
- **No `any`** — ever. Use `unknown` + type guard, or fix the actual type.
- Types are **inferred from Zod schemas** in `packages/shared`. Do not duplicate type definitions.
- Use `type` imports: `import type { Foo } from './foo'`

### Naming
| Thing | Convention | Example |
|---|---|---|
| Files | kebab-case | `auth.service.ts`, `nanny-card.tsx` |
| Variables / functions | camelCase | `getUserById`, `isAvailable` |
| Classes / types / interfaces | PascalCase | `AppError`, `NannyProfile` |
| Env vars | SCREAMING_SNAKE_CASE | `DATABASE_URL` |
| DB columns | snake_case (Prisma `@map`) | `created_at` |
| React components | PascalCase | `NannyCard`, `BookingStatusBadge` |

### Path aliases
| Alias | Resolves to |
|---|---|
| `@shared/*` | `packages/shared/src/*` |
| `@backend/*` | `apps/backend/src/*` |
| `@mobile/*` | `apps/mobile/src/*` |

### Environment / config
- **Never use `process.env` directly** in application code.
- All env vars are validated with Zod at startup in `src/lib/config.ts`.
- Export a typed `config` object and import that everywhere.

---

## Local Development

### Prerequisites
- Node.js 20+
- pnpm 9+
- Docker + Docker Compose (for Postgres + Redis locally)
- Firebase project with Auth enabled
- AWS credentials (for S3 — optional locally)

### Quick start

```bash
git clone <repo>
cd nanny-app
pnpm install

# Postgres (with PostGIS) + Redis
docker compose up -d

cp apps/backend/.env.example apps/backend/.env
# Fill in Firebase credentials and leave AWS vars empty for local dev

cd apps/backend
pnpm db:generate    # generate Prisma client
pnpm db:migrate:dev # run migrations

# From repo root — start everything
pnpm dev
```

---

## Running Tests

### Tiers

| Tier | Where | Needs the test stack? | Command |
|---|---|---|---|
| Unit / component | backend `src/__tests__`, shared, admin, mobile | no | `pnpm test:unit` |
| Integration (real DB + HTTP) | backend `src/__integration__` | **yes** | `pnpm test:integration` |
| E2E (browser) | `apps/admin/e2e` | **yes**, plus the Paymob-sandbox backend on :3002 and its tunnel | `pnpm --filter=@nanny-app/admin test:e2e` |
| E2E (device) | `apps/mobile/e2e` | **yes**, plus a backend, Metro and an Android emulator | `pnpm test:e2e:mobile` |

| Package | Runner |
|---|---|
| backend | Jest (two projects: `unit`, `integration`) |
| shared | Vitest |
| admin | Vitest + Testing Library + MSW; Playwright for E2E |
| mobile | Jest (`jest-expo`) + React Native Testing Library; Maestro for device E2E |

The device tier drives the real app on a real emulator and has more moving parts than the rest of
the suite put together — a debug APK, Metro, an AVD, and a Maestro CLI that is not on `PATH`.
Its prerequisites and the several non-obvious things that make a flow pass are in
[apps/mobile/e2e/README.md](../apps/mobile/e2e/README.md); read that before touching a flow.

The same lab also runs the **UI sweep** (`pnpm --filter @nanny-app/mobile e2e:ui-sweep`). It is not
a test: it screenshots every screen across small/large phones, font 1.0/1.3 and both Android nav
modes into a contact sheet for a person to look at, because E2E passes on text that is clipped or
covered. The layout rules it produced are in `apps/mobile/CLAUDE.md` ("Rules from the UI sweep");
follow them in any mobile UI change.

### The test stack

Integration and E2E tests run against real services — a real PostGIS database and a real Firebase
token path — so that a passing test means something. Everything is local, free and deterministic:

```bash
pnpm test:env          # Postgres+PostGIS, Mailpit, Auth emulator, Paymob fake
```

| Service | Port | Notes |
|---|---|---|
| PostGIS (`nannyapp_test`) | 55432 | Separate port/volume from the dev DB on 5432 — tests truncate every table |
| Mailpit | 1025 SMTP / 8025 HTTP | Assert on sent mail instead of mocking nodemailer |
| Firebase Auth emulator | 9099 | Project `demo-nannyapp`; the backend, admin and mobile all point at it |
| Paymob fake | 4010 | Signs webhooks with the real HMAC secret |

**Why the Auth emulator matters:** all three surfaces authenticate through Firebase, so pointing
them at one emulator lets tests mint and delete users freely while `verifyIdToken` still runs its
real code path. Enabled per surface by an env var (`FIREBASE_AUTH_EMULATOR_HOST`,
`VITE_FIREBASE_AUTH_EMULATOR_HOST`, `extra.firebaseAuthEmulatorHost`) that is unset in every real
build.

For an E2E run, also start the webhook tunnel and the backend against that stack. E2E pays
through Paymob's real TEST-mode sandbox by default, with test keys from the untracked
`apps/backend/.env.paymob-sandbox.local`:

```bash
pnpm paymob:tunnel
pnpm --filter=@nanny-app/backend start:test:paymob-sandbox
```

The device tier needs two more processes on top of that — an emulator and Metro — and a one-time
setup (Maestro CLI, an AVD, a debug build). All of it is in
[apps/mobile/e2e/README.md](../apps/mobile/e2e/README.md).

**Payment is exercised for real on both E2E tiers.** By default they pay on Paymob's real
TEST-mode sandbox: a flow types a test card into Paymob's checkout, and Paymob delivers the signed
webhook through a cloudflared tunnel. `PAYMOB_MODE=fake` (or `--paymob=fake`) swaps in the local
Paymob fake, which serves a copy of Paymob's checkout page, judges the test card typed, signs its
webhooks with the production HMAC helpers and delivers them itself, for working offline. The flows
are identical in both modes; the shared page text, cards and ports are in `test-support/paymob/`,
and the setup is in the mobile E2E README under "Paymob: fake or sandbox". The backend's Jest
integration suites always use the fake.

- **Coverage threshold**: 80% across lines/branches/functions (planned; the CI gate is not yet wired).

---

## Deployment

### Backend
**Today the backend runs on Vercel**, not ECS. The ECS Fargate pipeline described in this file
(architecture diagram, stack table) is the planned target; `deploy-backend.yml` is still a TODO stub.
- Vercel deploys from Git. `api/index.js` is the serverless function; it loads the esbuild bundle
  of `src/vercel.ts` (`dist/vercel-bundle.cjs`), and `vercel.json` rewrites every route to it and
  ships `dist/templates/**` with it.
- `src/vercel.ts` exports the Express app without listening, and does **not** start the Paymob
  reconciliation scheduler (intervals don't survive serverless invocations).
- The mobile app's default `API_BASE_URL` (`app.config.ts`) points at this Vercel deployment. The
  admin console is a separate Vercel project (`apps/admin/vercel.json`).
- Nothing in the repo applies Prisma migrations on deploy — `pnpm db:migrate` has to be run against
  the target database. Check how that is done before shipping a schema change.

### Infrastructure
`infra/` holds the Terraform for the planned AWS setup (ECS Express Mode, RDS, S3 + CloudFront). It has
not been applied to any account. PRs that touch it run offline checks (`infra.yml`); nothing deploys
automatically. First deployment, releases and the cutover from Vercel/Neon: [infra/README.md](../infra/README.md).

### Mobile
- EAS Update (OTA) is **not configured yet** — no `expo-updates` dependency, no channels in `eas.json`, no `updates`/`runtimeVersion` in `app.config.ts` — so every mobile change, JS-only or not, currently ships as a new binary via EAS Build
- Full native build via Expo EAS Build for native dependency changes
- App Store / Play Store submission via EAS Submit

### Environments
| Env | Branch | Backend URL | DB |
|---|---|---|---|
| development | local | `localhost:3000` | Local Docker |
| production (current) | Vercel Git deploy | `backend-beige-nine-55.vercel.app` | see the Vercel project's `DATABASE_URL` |
| staging (planned) | `develop` | `api.staging.nannyapp.com` | RDS dev instance |
| production (planned) | `main` | `api.nannyapp.com` | RDS prod instance |

---

## Project Status

- [ ] Requirements finalised
- [ ] Shared Zod schemas defined
- [ ] Prisma schema complete
- [ ] Backend services implemented
- [ ] Backend API tested
- [ ] Mobile navigation wired up
- [ ] Mobile screens implemented
- [ ] Terraform applied to an AWS account
- [ ] CI/CD green
- [ ] Production launch

---

## Decisions to Revisit

| Decision | Why it might change |
|---|---|
| REST API (no GraphQL) | If mobile queries become complex with many joins, consider GraphQL |
| Backend on Vercel serverless (ECS Fargate is the planned target) | Interval jobs don't survive invocations, so Paymob reconciliation doesn't run there; once a background job is needed, move to always-on hosting (or a cron trigger) |
| Location is the nanny's single saved home base (no live tracking yet) | Live tracking during a booking would need a realtime channel: Firestore as planned (a second DB), or WebSockets on the backend |
| Phone-first auth (SMS by default; email + password, Google, Apple beside it) | Every sign-in sends a real SMS; if cost bites, lean harder on the email door |
| Single AWS region | If launching internationally, multi-region RDS and CloudFront geo-restriction needed |
| Per-user push via FCM tokens stored in `device_tokens` | Broadcasts (promos, announcements) would want FCM topics on top |
| E2E pays on Paymob's real TEST sandbox by default (`PAYMOB_MODE=fake` opt-in) | Depends on the network, the cloudflared tunnel, the test keys and Paymob's firewall; if sandbox flakiness costs more runs than it catches, make the fake the default again |
| Force update compares the native `version` string only (per platform, admin-recorded) | If releases ship without bumping `version`, switch to comparing build numbers (iOS buildNumber / Android versionCode) |
| Announcements publish in-request (batched FCM, no queue) | Fine for thousands of mothers inside Vercel's 60 s; past the low tens of thousands, or once scheduled sends are wanted, drive `NotificationBroadcast` (it already carries status and counts) from a queue |
| Announcement images show in the Android push banner only | iOS banners need a Notification Service Extension (a native target, so a new EAS build) |
