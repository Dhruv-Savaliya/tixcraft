# Tixcraft

> **Engineered for experiences.**  
> Full-stack Event Ticket Booking System — Incubyte Software Craftsperson Apprenticeship TDD Kata foundation.

**Current Status:** All 11 required REST endpoints and the customer/admin SPA flows are implemented test-first: register/login with JWT, role-based access control, event CRUD with soft delete, search, add-seats, transactional booking (no overselling, price snapshot), booking history and owner-only cancellation. See [Test Report](#test-report) for measured results.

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
- **Not added (time-boxed):** auth rate limiting (`429 RATE_LIMITED` in the spec) and `react-hook-form`; forms use plain controlled inputs.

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

4. **Generate Prisma Client:**

   ```bash
   pnpm db:generate
   ```

5. **Run database migrations (requires valid `DIRECT_URL` / `DATABASE_URL`):**

   ```bash
   pnpm db:migrate
   ```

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
| `POST /auth/login`           | Public        | `200` `{accessToken,user}`                                                                         |
| `POST /events`               | Admin         | `201` Event                                                                                        |
| `GET /events`                | Authenticated | `200` upcoming, non-deleted events                                                                 |
| `GET /events/search`         | Authenticated | `200` filters: `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPriceMinor`, `maxPriceMinor` |
| `PUT /events/:id`            | Admin         | `200` Event (seats only change via add-seats)                                                      |
| `DELETE /events/:id`         | Admin         | `204` soft delete, bookings preserved                                                              |
| `POST /events/:id/book`      | Authenticated | `201` Booking `{tickets}`                                                                          |
| `POST /events/:id/add-seats` | Admin         | `200` Event `{seats}`                                                                              |
| `GET /bookings/me`           | Authenticated | `200` own bookings with event summary                                                              |
| `POST /bookings/:id/cancel`  | Owner only    | `200` Booking, seats restored once                                                                 |

### Key design decisions

- **No overselling:** booking and cancellation run in one Prisma transaction that first takes `SELECT … FOR UPDATE` on the event row (same lock order everywhere), re-checks state under the lock, then writes. A failed booking insert rolls the seat decrement back. Verified against real PostgreSQL with 12 parallel bookings on 5 seats.
- **Price snapshot:** `totalPriceMinor = price × tickets` is stored at booking time; later price edits do not change it.
- **Time boundary:** `startsAt <= now` is not bookable or cancellable. The clock is injected (`CLOCK`) so this is deterministic in tests.
- **Event codes** are trimmed and upper-cased; uniqueness is enforced by a database unique index and surfaced as `409 DUPLICATE_EVENT_CODE`. Emails are trimmed and lower-cased (`409 DUPLICATE_EMAIL`).
- **Admin cannot cancel someone else's booking** (`403`); identity always comes from the verified JWT, never the request body. Unknown body fields are rejected (`400`), which blocks role injection.
- **Frontend session:** the JWT is kept in `sessionStorage` (cleared with the tab) and attached by one API helper. Any `401` clears the session and redirects to login. UI hiding is only usability; the API enforces every rule.

---

## Test Report

Backend features were written test-first (see the `test(...)` RED commit followed by the `feat(...)` GREEN commit for each slice in `git log`). Results below are measured, not estimated.

| Suite                                        | Command                                 | Result                                                                                                                                                                                                                          |
| -------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API unit (Jest, mocked persistence)          | `pnpm --filter @tixcraft/api test:unit` | 72 passed                                                                                                                                                                                                                       |
| API HTTP e2e (Supertest, mocked persistence) | `pnpm --filter @tixcraft/api test:e2e`  | 34 passed                                                                                                                                                                                                                       |
| Web unit/component (Vitest + RTL)            | `pnpm --filter @tixcraft/web test:unit` | 26 passed                                                                                                                                                                                                                       |
| PostgreSQL integration (real DB)             | `pnpm test:integration`                 | Passes in GitHub Actions against a PostgreSQL 16 service (concurrent booking/cancel, rollback, constraints, search, soft delete). Requires `TEST_DATABASE_URL`; not run on the author's machine, which has no local PostgreSQL. |
| Web e2e (Playwright)                         | `pnpm --filter @tixcraft/web test:e2e`  | Foundation smoke test in CI; full customer/admin browser journeys are not yet automated                                                                                                                                         |

Coverage was not measured and no target is claimed.

---

## Known Gaps

- No auth rate limiting yet (`429`), no deployment, and no screenshots yet.
- Playwright covers only the foundation smoke test; booking/cancel/admin flows are covered by component tests with mocked `fetch`, plus API-level integration tests.
- `prompts/` currently holds the master prompt; the full Claude Code session export still needs to be added (after redacting local paths and credentials).

---

## My AI Usage

### AI Tools Used

- **ChatGPT:** Used during Phase 0 to draft planning documents (`docs/01`–`09` content baseline) and structure the master development prompt (`prompts/master-prompt.txt`).
- **Antigravity:** Used during Phase 0–1 to convert the engineering specifications into Markdown files, reconcile [phase-0.md](docs/phase-0.md), configure the pnpm workspace, shared packages, NestJS/Prisma/Next.js foundation, and implement the initial `health`, `health/ready`, and frontend connectivity status via TDD.

### Verification Performed

- Checked npm package dist-tags and peer dependencies to select compatible stable versions (Node `24.18.0`, Prisma `7.10.1` instead of `8.0.0-rc`, NestJS `11.2.12` CJS for Jest compatibility, TypeScript `5.9.3`, Next.js `16.5.1`).
- Executed TDD Red-Green cycles for `GET /api/health`, `GET /api/health/ready`, and the frontend `HealthStatusCard` component, observing real failing runs before writing implementation code.
- Configured integration test safeguards in `apps/api/test/run-integration-tests.cjs` to prevent destructive runs against missing, development, or production databases.

- **Claude Code (Claude Sonnet 5.5):** Implemented authentication/RBAC, events, search, booking and cancellation in the API and the matching SPA screens. For each slice it wrote failing tests first and committed them (RED), then implemented (GREEN). Commits carry a `Co-Authored-By: Claude Sonnet 5.5` trailer.

### Reflection

- The real-PostgreSQL integration test caught a genuine contract bug the mocked tests could not: `POST /bookings/:id/cancel` returned `201` instead of `200`. Mocked service tests prove logic; only the database run proves locking, rollback and constraints.
- `@nestjs/jwt` v12 failed under Jest/CommonJS, so v11 was pinned instead of changing the build setup.
- I must still be able to explain every file myself (request → guard → service → transaction); AI output was reviewed, not trusted blindly.
