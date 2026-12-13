# Tixcraft

> **Engineered for experiences.**  
> Full-stack Event Ticket Booking System — Incubyte Software Craftsperson Apprenticeship TDD Kata foundation.

**Current Status:** All 11 required REST endpoints and the customer/admin web app are built test-first and pass CI. Beyond the brief: rotating refresh-token sessions, auth rate limiting, server-side cursor pagination, and a ticket-stub UI redesign. See the [Test Report](#test-report) and [reports/](reports/test-report-2026-12-13.md) for measured results.

---

## Assessment Objective & Architecture Interpretation

- **Official Requirements:** REST backend, persistent relational/document database, token-based authentication, React SPA with HTML5/CSS3/Tailwind, responsive UI, genuine Red-Green-Refactor TDD, and transparent AI usage.
- **Next.js SPA Interpretation:** The frontend uses **Next.js App Router** as a **client-driven React SPA** communicating exclusively with the standalone **NestJS REST API** (`apps/api`). No Next.js API routes are used as backend replacements. **React + Vite** remains the documented fallback if the assessor requires a traditional SPA.
- **Database Choice:** PostgreSQL (Supabase-ready) with Prisma ORM (`7.10.1` + `@prisma/adapter-pg`) and database-level `CHECK` constraints via SQL migrations for nonnegative seats, positive ticket counts, normalized lowercase emails / uppercase event codes, and safe integer monetary bounds (INR paise).

---

## Technology Stack

### Current Foundation Dependencies

- **Workspace & Tooling:** pnpm Workspaces (`11.15.0`), Node.js (`24.x` LTS), TypeScript (`5.9.3` strict mode), ESLint (`9.39.5`), Prettier, EditorConfig, GitHub Actions
- **Frontend (`@tixcraft/web`):** Next.js (`16.5.1`), React (`19.3.1`), Tailwind CSS (`4.3.5`), TanStack Query (`5.108.7`), Lucide React, Zod, `clsx`, `tailwind-merge`
- **Backend (`@tixcraft/api`):** NestJS (`11.2.12`), Express platform, `@nestjs/config`, `@nestjs/swagger` (OpenAPI), `helmet`, `class-validator`, `class-transformer`, `zod`, Prisma (`7.10.1`), `@prisma/adapter-pg`, `pg`
- **Shared Packages:** `@tixcraft/contracts`, `@tixcraft/typescript-config`, `@tixcraft/eslint-config`
- **Testing:** Jest (`30.5.2`), Supertest (`7.3.2`), Vitest (`5.1.2`), React Testing Library, Testing Library `user-event`, Playwright (`1.66.0`)

### Added for the features

- **Auth:** `@nestjs/jwt` v11 (v12 is ESM-only and incompatible with this CommonJS build) and `bcryptjs` (pure JS, no native build step). No Passport — a small `JwtAuthGuard` verifies the bearer token.
- **Rate limiting:** `@nestjs/throttler` on the auth routes (`429 RATE_LIMITED`).
- **Fonts:** Bricolage Grotesque and Instrument Sans through `next/font`.
- **Not added (time-boxed):** `react-hook-form`; forms use plain controlled inputs.

---

## Workspace Structure

```text
tixcraft/
  apps/
    api/                     # Standalone NestJS REST API + Prisma
      prisma/
        migrations/          # Versioned SQL migrations + CHECK constraints
        schema.prisma
      src/
        auth/                # Module boundary (Phase 3)
        bookings/            # Module boundary (Phase 5-6)
        common/              # Exception filter & request logging interceptor
        config/              # Zod environment validation
        database/            # PrismaService + pg pool lifecycle
        events/              # Module boundary (Phase 4)
        health/              # GET /api/health & GET /api/health/ready
        users/               # Module boundary (Phase 3)
      test/                  # Supertest e2e & isolated PostgreSQL integration tests
    web/                     # Client-driven Next.js App Router SPA
      src/
        app/                 # App Router pages, layout, loading, error, not-found
        components/          # Layout shell & reusable UI primitives
        features/health/     # Live backend connectivity status & retry card
        lib/                 # Env validation, centralized API client, cn utility
        providers/           # TanStack Query provider
        services/            # API health client functions
      tests/                 # Vitest + RTL unit tests & Playwright e2e tests
  packages/
    contracts/               # Shared API response/error types & domain enums
    eslint-config/           # Shared ESLint flat configs
    typescript-config/       # Shared strict TypeScript base configs
  docs/                      # Engineering specifications (01-09) & Phase 0 traceability
  prompts/                   # Preserved original assessment prompts & AI logs
  reports/                   # Test reports (populated during verification)
  .github/workflows/ci.yml   # GitHub Actions CI pipeline
```

---

## Prerequisites

- **Node.js:** `>= 22.0.0` (verified on `v24.18.0`)
- **pnpm:** `>= 10.0.0` (verified on `11.15.0`)
- **PostgreSQL:** Supabase PostgreSQL (or local PostgreSQL 16+) for database migrations and integration tests

---

## Installation & Environment Setup

1. **Install dependencies from the repository root:**

   ```bash
   pnpm install
   ```

2. **Create local environment files (never commit real `.env` files):**

   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

3. **Configure Supabase PostgreSQL in `apps/api/.env`:**
   - `DATABASE_URL`: Supabase **Transaction Pooler** connection string (port `6543`, `?pgbouncer=true&sslmode=require`) for API runtime.
   - `DIRECT_URL`: Supabase **Direct / Session** connection string (port `5432`, `?sslmode=require`) for `prisma migrate` (required because transaction-mode poolers do not support migration advisory locks).
   - `TEST_DATABASE_URL`: A separate, isolated PostgreSQL test database URL (never point this at development or production data).

   - `JWT_SECRET`: a random string of at least 32 characters (the API refuses to start without it).
   - `CORS_ORIGIN`: the web origin, default `http://localhost:3000`.
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`: used only by the admin seed script (below).

4. **Generate Prisma Client:**

   ```bash
   pnpm db:generate
   ```

5. **Apply database migrations (requires valid `DIRECT_URL` / `DATABASE_URL`):**

   ```bash
   pnpm db:migrate        # applies existing migrations (prisma migrate deploy)
   ```

   Use `pnpm db:migrate:dev` only when authoring a new migration.

6. **Create the admin account** (set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `apps/api/.env` first):

   ```bash
   pnpm db:seed
   ```

7. **Run the apps:** `pnpm dev` (API on `:4000`, web on `:3000`), then register a customer in the browser and log in as the admin you seeded.

## Admin account

Where it is: there is no admin sign-up. The only way to get an admin is `pnpm db:seed`, run by whoever operates the server, using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the environment (no password is stored in the code). It creates the account, or resets that account's password and role if it already exists, so it can be run again safely.

How it is protected:

- **No public path to admin:** `POST /auth/register` always creates a `CUSTOMER`. A request body containing `role` is rejected with `400`, and the service ignores roles entirely.
- **Role comes only from the signed token:** the API reads the role from the verified JWT, never from the request. Every admin route (`POST /events`, `PUT /events/:id`, `DELETE /events/:id`, `POST /events/:id/add-seats`) sits behind both the JWT guard and a role guard that answers `403` to customers. The admin pages in the web app are only a convenience; the API enforces the rule.
- **Admin is not a master key:** cancelling a booking still requires owning it, even for an admin.
- **Credentials:** passwords are stored as bcrypt hashes; login failures give one generic message; auth routes are rate limited (10 requests a minute per IP by default); access tokens last 15 minutes and refresh tokens rotate.
- **Limits to know about:** a role change takes effect when the access token is renewed (up to 15 minutes), there is no multi-factor sign-in, and there is no tool to remove an admin other than changing the database.

## Screenshots

Captured from the production build with sample data (mocked API responses), so the screens can be shown without seeding a database.

| Home                                  | Log in                                   |
| ------------------------------------- | ---------------------------------------- |
| ![Home](docs/screenshots/00-home.png) | ![Log in](docs/screenshots/01-login.png) |

| Events                                    | Booking dialog                                            |
| ----------------------------------------- | --------------------------------------------------------- |
| ![Events](docs/screenshots/02-events.png) | ![Booking dialog](docs/screenshots/03-booking-dialog.png) |

| My bookings                                      | Admin                                   |
| ------------------------------------------------ | --------------------------------------- |
| ![My bookings](docs/screenshots/04-bookings.png) | ![Admin](docs/screenshots/05-admin.png) |

| Phone (390 px)                                              | Phone filter drawer                                            |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| ![Events on a phone](docs/screenshots/06-events-mobile.png) | ![Filter drawer](docs/screenshots/07-filter-drawer-mobile.png) |

| Dark theme                                           | Landing page FAQ                    |
| ---------------------------------------------------- | ----------------------------------- |
| ![Events, dark](docs/screenshots/08-events-dark.png) | ![FAQ](docs/screenshots/09-faq.png) |

Final screenshots (light and dark, desktop 1280 px and phone 390 px, visitor, customer and admin views, booking dialog, ticket): [docs/screenshots/final/](docs/screenshots/final). They use mocked API responses with sample data.

---

## Deployment (Vercel + Render)

The backend runs on Render, the frontend on Vercel. The browser only ever talks to the Vercel domain: Next forwards `/api/*` to Render (a same-origin proxy). This matters because the refresh cookie is `SameSite=Lax`; `*.vercel.app` and `*.onrender.com` are different sites, so a direct cross-site call would never receive the cookie and a page refresh would sign the user out. Through the proxy the cookie stays first-party and the auth model is unchanged.

**Render (backend)**

| Setting       | Value                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Build command | `pnpm install --frozen-lockfile && pnpm db:generate && pnpm build:contracts && pnpm --filter @tixcraft/api build && pnpm db:migrate`  |
| Start command | `pnpm --filter @tixcraft/api start`                                                                                                   |
| Health check  | `/api/health`                                                                                                                         |
| Environment   | `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` (32+ chars), `JWT_EXPIRES_IN=15m`, `AUTH_RATE_LIMIT`, `CORS_ORIGIN` |
| Database CA   | Secret File `prod-ca-2021.crt`, then `DATABASE_SSL_CA_PATH=/etc/secrets/prod-ca-2021.crt`                                             |

`CORS_ORIGIN` must be the exact Vercel origin (for example `https://your-app.vercel.app`, no trailing slash). The API also uses it to reject cross-site `POST /auth/refresh` and `/auth/logout`. The free plan sleeps after about 15 minutes idle, so the first request after a pause is slow.

**Vercel (frontend)**

| Setting               | Value                                                                   |
| --------------------- | ----------------------------------------------------------------------- |
| Root directory        | `apps/web`                                                              |
| Build command         | `cd ../.. && pnpm build:contracts && pnpm --filter @tixcraft/web build` |
| `NEXT_PUBLIC_API_URL` | `/api`                                                                  |
| `API_PROXY_TARGET`    | `https://tixcraft-api.onrender.com` (the Render service URL, no `/api`) |

`apps/web/vercel.json` pins the framework, build command and output directory (`.next`), so those project settings in the Vercel dashboard are overridden. Leave **Output Directory** and **Install Command** empty in the dashboard: the first deploy failed with `NEXT_OUTPUT_DIR_MISSING` because the install command had been pasted into the Output Directory field.

Both variables are read at build time, so redeploy Vercel after changing either. Locally neither proxy variable is needed: the default `NEXT_PUBLIC_API_URL=http://localhost:4000/api` calls the API directly.

**Verified through the proxy against the live Render API (13 Dec 2026, local production build with the same two variables):** `/api/health/ready` returned `{"status":"ok","database":"up"}`; a wrong login returned 401; an admin login returned 200 with `tix_rt` set `HttpOnly; Secure; SameSite=Lax; Path=/api/auth`; refresh returned 200 and rotated the token; replaying the old token returned 401; logout returned 204; a refresh carrying a foreign `Origin` returned 403. A full in-browser run on the Vercel domain is the last check after the first deploy.

**Known limits of this setup**

- All users reach Render through Vercel, so the API's per-IP auth rate limit sees Vercel's address rather than each visitor's and behaves like a site-wide limit. Raise `AUTH_RATE_LIMIT` on Render if real users hit 429; making the API read the visitor IP from a second proxy hop is a backend change that was not made.
- The deployed app and local development share one Supabase database.

---

## Development & Testing Commands

### Run Applications

- `pnpm dev` — Start both API (`http://localhost:4000`) and Web (`http://localhost:3000`) concurrently
- `pnpm dev:api` — Start only NestJS API
- `pnpm dev:web` — Start only Next.js frontend
- `pnpm build` — Build `@tixcraft/contracts`, `@tixcraft/api`, and `@tixcraft/web`

### Local URLs

- **Frontend SPA:** `http://localhost:3000`
- **API Base URL:** `http://localhost:4000/api`
- **API Liveness:** `http://localhost:4000/api/health`
- **API Database Readiness:** `http://localhost:4000/api/health/ready`
- **Swagger UI (non-production only):** `http://localhost:4000/api/docs`

### Quality & Verification

- `pnpm lint` — ESLint across contracts, API, and web
- `pnpm typecheck` — TypeScript `--noEmit` across contracts, API, and web
- `pnpm format` / `pnpm format:check` — Prettier formatting
- `pnpm test:unit` — Backend Jest unit tests + Frontend Vitest/RTL tests
- `pnpm --filter @tixcraft/api test:e2e` — Supertest HTTP endpoint tests
- `pnpm test:integration` — Isolated PostgreSQL constraint & readiness tests (requires `TEST_DATABASE_URL`; aborts if missing or matching dev/prod DB)
- `pnpm db:seed` — Creates/re-asserts the admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `apps/api/.env` (public registration can never create an admin)

---

## API Overview

All routes are under `/api`; JSON; `Authorization: Bearer <JWT>` on everything except auth. Errors use `{ statusCode, code, message }`. Money is integer INR paise. Full contract: [docs/05](docs/05-api-requirements-and-contracts.md).

| Endpoint                     | Access        | Success                                                                                            |
| ---------------------------- | ------------- | -------------------------------------------------------------------------------------------------- |
| `POST /auth/register`        | Public        | `201` `{id,email,role}` (always `CUSTOMER`)                                                        |
| `POST /auth/login`           | Public        | `200` `{accessToken,user}`; sets the HttpOnly refresh cookie                                       |
| `POST /auth/refresh`         | Cookie        | `200` new `{accessToken,user}` (extra to the 11 required routes)                                   |
| `POST /auth/logout`          | Cookie        | `204`, revokes the session (extra)                                                                 |
| `PATCH /auth/me`             | Authenticated | `200` update display name (extra)                                                                  |
| `POST /auth/change-password` | Authenticated | `200` new session; other sessions revoked (extra)                                                  |
| `GET /admin/stats`           | Admin         | `200` totals for the admin overview (extra)                                                        |
| `POST /auth/verify-email`    | Public        | `200` consume a verification link (extra)                                                          |
| `POST /auth/forgot-password` | Public        | `200` always; sends a reset link when allowed (extra)                                              |
| `POST /auth/reset-password`  | Public        | `200` new password, all sessions revoked (extra)                                                   |
| `GET /auth/google`           | Public        | `302` to Google; callback sets the session cookie (extra)                                          |
| `POST /events`               | Admin         | `201` Event                                                                                        |
| `GET /events`                | Authenticated | `200` upcoming, non-deleted events                                                                 |
| `GET /events/search`         | Authenticated | `200` filters: `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPriceMinor`, `maxPriceMinor` |
| `PUT /events/:id`            | Admin         | `200` Event (seats only change via add-seats)                                                      |
| `DELETE /events/:id`         | Admin         | `204` soft delete, bookings preserved                                                              |
| `POST /events/:id/book`      | Authenticated | `201` Booking `{tickets}`                                                                          |
| `POST /events/:id/add-seats` | Admin         | `200` Event `{seats}`                                                                              |
| `GET /bookings/me`           | Authenticated | `200` own bookings with event summary; optional `?status=CONFIRMED\|CANCELLED`                     |
| `POST /bookings/:id/cancel`  | Owner only    | `200` Booking, seats restored once                                                                 |

List endpoints (`GET /events`, `GET /events/search`, `GET /bookings/me`) are paginated on the server: optional `limit` (1-100, default 20) and an opaque `cursor`; the body stays a JSON array and the next cursor is returned in the `X-Next-Cursor` header.

### Extra features beyond the brief

- **Account page** (`/profile`): display name and change password (verifies the current password, revokes every other session, issues a fresh one).
- **Bookings:** server-side status filter (All / Confirmed / Cancelled), a ticket view with a printable layout, copy reference, calendar (`.ics`) export.
- **Admin overview:** live events, upcoming, sold out, bookings, tickets sold, revenue, customers.
- **Hardening:** constant-time login (a dummy bcrypt compare for unknown emails, so timing cannot reveal which emails exist); security headers on the web app (nosniff, frame denial, referrer and permissions policy, CSP without script-src because Next and the theme script are inline); 60 s request timeout and a "server may be waking up" notice for Render cold starts.

### Discovery and personalisation (final upgrade, 13 Dec)

Design reasoning, hypotheses and rejected alternatives: [docs/10](docs/10-product-ux-and-design-system.md); task split: [docs/11](docs/11-workstreams-and-tasks.md). No schema, API or auth change.

- **Discovery:** quick filters (This weekend in IST, Free, category chips built from real events) are real `/events/search` calls; the landing page shows the next three real events to signed-in users.
- **Artwork:** events have no image field, so cards use original generated per-category artwork, labelled as illustrative.
- **Personalisation (optional, this browser only):** chosen interests, saved and recently viewed events in `localStorage` per user; deterministic "Picked for you"; change or reset on the events and account pages. No popularity or "trending" claims, because there is no such data.
- **Booking confidence:** dialog shows event, venue, IST date, countdown, unit price, availability, total and the cancellation rule. No seat hold exists, so none is claimed and there is no checkout timer. A network failure, timeout or 502/503/504 is treated as an unknown outcome: no retry, a pointer to My bookings.
- **Ticket:** status, countdown and booking reference, with a note that it is not a scannable entry code.

### Email, recovery and Google sign-in

- **Email (Brevo REST API, not SMTP):** `MailModule` sends branded HTML + plain-text emails for verification, password reset, booking confirmation and booking cancellation. A provider outage is logged and never fails registration or a booking (mail is sent after the data is committed). Booking emails go only to verified addresses.
- **Verification:** 30 minute, single-use, hashed tokens; the link opens a page and the user presses **Confirm email** (a POST), so mail scanners that GET links cannot use the token up. Login is not blocked for unverified users (keeps the assessment contract); existing accounts stay unverified until they verify.
- **Password recovery:** 15 minute single-use link, identical response for known and unknown emails, 60 s per-account cooldown, resets revoke every session. Google-only accounts get a notice, never a reset link.
- **Google:** authorization-code flow with PKCE, state and nonce via `google-auth-library`; the id token is verified (signature, issuer, audience, expiry, `email_verified`); accounts are matched by Google's stable `sub`. A matching email on a password account is refused (`GOOGLE_EMAIL_EXISTS`); linking requires being signed in. Google users are always `CUSTOMER`. The callback sets the HttpOnly refresh cookie and redirects to `APP_URL`; no token ever appears in a URL.
- Required API environment: `MAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `MAIL_FROM_NAME`, `MAIL_FROM_EMAIL` (a sender verified in Brevo), `APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`. The Google console must list the callback URL exactly.

**Public discovery and guest booking (13 Dec, evening):** a separate read-only `GET /api/public/events` (presentation fields only) lets visitors browse; `/events` and `/events/search` stay protected (tested). A guest pressing Book gets a Log in / Create account choice carrying only the event id as `returnTo=/events?book=<id>`; `returnTo` is validated as a same-site relative path (no external URLs); after login the real event is reloaded and the booking dialog reopens. The public nav is Events, About, Log in, Create account (no Status). Hero: dark stage with a CSS 3D ticket showing a real event (tilt off for touch, small screens and reduced motion). **Not done:** hero photograph (the Unsplash download returned HTTP 401 from this machine, so no unlicensed or hotlinked image was used), a Three.js model, tilt unit tests, returnTo after register (registration now goes through email verification), deep link to an event beyond the first loaded page.

**Midnight Electric redesign (13 Dec, final):** frontend only. The `--tix-*` tokens were remapped (dark #09090B / lime #D4FA45, light #F5F5F0) so every shared component restyled at once; a new `--tix-primary-text` keeps lime-on-light text readable. Three layouts: public (floating navbar), authentication (bare, split-screen forms) and a signed-in dashboard with a floating collapsible sidebar (248 px / 72 px, preference remembered, drawer on phones, same shell for admin). Landing: oversized kinetic headline (one load animation, reduced-motion safe), CSS 3D ticket on a real event, bento of real upcoming events, categories that actually have events, final call to action. Screenshots (before: `docs/screenshots/final/`, after: `docs/screenshots/redesign/`). **Not done:** licensed event photography (Unsplash download blocked from this machine, so category artwork stays), magnetic buttons and parallax, a dedicated bento redesign of the admin and booking screens (they inherit the new tokens and shell), Playwright re-run locally.

### Key design decisions

- **No overselling:** booking and cancellation run in one Prisma transaction that first takes `SELECT … FOR UPDATE` on the event row (same lock order everywhere), re-checks state under the lock, then writes. A failed booking insert rolls the seat decrement back. Verified against real PostgreSQL with 12 parallel bookings on 5 seats.
- **Price snapshot:** `totalPriceMinor = price × tickets` is stored at booking time; later price edits do not change it.
- **Time boundary:** `startsAt <= now` is not bookable or cancellable. The clock is injected (`CLOCK`) so this is deterministic in tests.
- **Event codes** are trimmed and upper-cased; uniqueness is enforced by a database unique index and surfaced as `409 DUPLICATE_EVENT_CODE`. Emails are trimmed and lower-cased (`409 DUPLICATE_EMAIL`).
- **Admin cannot cancel someone else's booking** (`403`); identity always comes from the verified JWT, never the request body. Unknown body fields are rejected (`400`), which blocks role injection.
- **Sessions:** the access JWT (15 minutes) is kept in memory only. A 7-day refresh token lives in an HttpOnly, SameSite=Lax cookie scoped to `/api/auth` and is stored in the database only as a SHA-256 hash. Each refresh rotates it with one atomic update; replaying a used token revokes the whole login. `/auth/refresh` and `/auth/logout` also check the `Origin` header (CSRF defence). Any `401` in the web app clears the session.
- **Pagination:** keyset (cursor) over `(startsAt, id)` for events and `(bookedAt, id)` for bookings, so pages stay stable while data changes and use the index. All paging is done by the API; the web app only asks for the next page.
- **Rate limiting:** register, login, refresh and logout allow 10 requests per minute per IP (`AUTH_RATE_LIMIT`), answered as `429 RATE_LIMITED`.
- **Admin writes use the same lock order as booking:** update and soft-delete lock the event row first, so they serialize with bookings and cancellations.

---

## Test Report

Features were written test-first: a `test(...)` commit that fails, then the `feat(...)` commit that makes it pass (see `git log`: each behaviour has a `test(...)` commit followed by its `feat/fix(...)` commit). The full report with commands and what each suite proves is in [reports/test-report-2026-12-13.md](reports/test-report-2026-12-13.md). Results are measured, not estimated.

| Suite                                        | Command                                 | Result                                                              |
| -------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------- |
| API unit (Jest, mocked persistence)          | `pnpm --filter @tixcraft/api test:unit` | 107 passed                                                          |
| API HTTP e2e (Supertest, mocked persistence) | `pnpm --filter @tixcraft/api test:e2e`  | 77 passed                                                           |
| Web unit/component (Vitest + RTL)            | `pnpm --filter @tixcraft/web test:unit` | 211 passed (33 files)                                               |
| PostgreSQL integration (real DB)             | `pnpm test:integration`                 | Passes in GitHub Actions (PostgreSQL 16); needs `TEST_DATABASE_URL` |
| Browser journeys (Playwright, real stack)    | `pnpm --filter @tixcraft/web test:e2e`  | 6 journeys; 5 passed against production                             |     |

Front-end speed and layout stability were measured before and after the redesign: [reports/performance-2026-12-13.md](reports/performance-2026-12-13.md) (layout shift 0.338 to about 0; paint times unchanged on localhost).

The integration and browser suites run in CI because the author's machine has no PostgreSQL. A clean clone of `main` was installed, linted, type-checked, unit tested, e2e tested and built successfully. Coverage was not measured and no target is claimed.

---

## Known Gaps

- Deployed (Vercel + Render + Supabase) and browser-tested on the live domain; no load test, so no throughput claim.
- Email verification, password reset and Google sign-in are implemented and tested with mocked providers. Real Brevo delivery and the Google consent screen need the deployed credentials and are verified by hand (see the test report).
- Saved events and interests are stored per browser, not per account (no table by design); they do not follow a user to another device. Rails such as "Picked for you" use the first loaded page of events.
- `GET /api/public/events` is unauthenticated and not rate limited. Abuse is bounded by `limit` (max 100) and keyset paging. A per-IP limit was not added on purpose: Render sees every Vercel visitor as one IP, so it would throttle all visitors together. A real fix needs a `trust proxy` backend change.
- Production currently has no upcoming events until an admin creates some, so the public landing shows an empty state.
- Countdowns use the browser clock; the server decides at booking time.
- Not built: CSP has no `script-src`.
- Migrations are not automatic on Render unless the build command ends with `pnpm db:migrate`. Apply additive migrations before API code that reads the new column goes live (a missed `users.name` migration caused ~12 minutes of 500s on login and registration on 13 Dec; fixed by running `prisma migrate deploy`).
- Two browser tabs refreshing at the same instant can look like token reuse and sign the user out (no grace window).
- A role change applies when the access token is renewed (up to 15 minutes); no multi-factor sign-in.
- Screenshots use sample data from mocked responses; integration and browser suites were verified in CI only.
- The planning conversation from ChatGPT is not exported into `prompts/` yet.

---

## My AI Usage

### AI Tools Used

- **ChatGPT:** Used during Phase 0 to draft planning documents (`docs/01`–`09` content baseline) and structure the master development prompt (`prompts/master-prompt.txt`).
- **Antigravity:** Used during Phase 0–1 to convert the engineering specifications into Markdown files, reconcile [phase-0.md](docs/phase-0.md), configure the pnpm workspace, shared packages, NestJS/Prisma/Next.js foundation, and implement the initial `health`, `health/ready`, and frontend connectivity status via TDD.

- **Claude Code, final upgrade session (13 Dec):** discovery, personalisation, booking-confidence and ticket work described in [docs/10](docs/10-product-ux-and-design-system.md). Genuine red/green commits (tests first, failing, committed, then implementation), screenshots from real Edge via Playwright, and an honest list of what was not verified. The original prompt is kept in `prompts/final-upgrade-prompt-2026-12-13.txt`.

### Verification Performed

- Checked npm package dist-tags and peer dependencies to select compatible stable versions (Node `24.18.0`, Prisma `7.10.1` instead of `8.0.0-rc`, NestJS `11.2.12` CJS for Jest compatibility, TypeScript `5.9.3`, Next.js `16.5.1`).
- Executed TDD Red-Green cycles for `GET /api/health`, `GET /api/health/ready`, and the frontend `HealthStatusCard` component, observing real failing runs before writing implementation code.
- Configured integration test safeguards in `apps/api/test/run-integration-tests.cjs` to prevent destructive runs against missing, development, or production databases.

- **Claude Code (Claude Sonnet 5.5):** Built authentication and sessions, events, search, booking and cancellation in the API and the matching screens, the Playwright journeys, the visual redesign and this documentation. For each slice it wrote failing tests first and committed them (RED), then implemented (GREEN), then pushed after CI. It followed its `frontend-design` skill when designing the interface. Design decisions (refresh-cookie sessions, pagination, rate limiting, hashing choice) were put to the owner before building. Commits carry a `Co-Authored-By: Claude Sonnet 5.5` trailer, and the session logs are in `prompts/`.

### Reflection

- The real-PostgreSQL integration test caught a genuine contract bug the mocked tests could not: `POST /bookings/:id/cancel` returned `201` instead of `200`. Mocked service tests prove logic; only the database run proves locking, rollback and constraints.
- `@nestjs/jwt` v12 failed under Jest/CommonJS, so v11 was pinned instead of changing the build setup.
- I must still be able to explain every file myself (request → guard → service → transaction); AI output was reviewed, not trusted blindly.
