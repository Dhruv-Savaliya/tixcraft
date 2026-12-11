# Tixcraft

> **Engineered for experiences.**  
> Full-stack Event Ticket Booking System — Incubyte Software Craftsperson Apprenticeship TDD Kata foundation.

**Current Status:** Phase 1 foundation is initialized (`@tixcraft/web`, `@tixcraft/api`, `@tixcraft/contracts`, Prisma schema + initial SQL constraints migration, and live health/readiness verification). Business features (auth, events, booking, cancellation) are intentionally unimplemented and will be built incrementally through TDD in Phases 3–7.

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

### Intended Future Dependencies (Added in Corresponding TDD Phases)

- **Phase 3 (Auth & Security):** `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `@types/passport-jwt`, `bcrypt`, `@types/bcrypt`, `@nestjs/throttler`
- **Phase 3–7 (Frontend Forms):** `react-hook-form`, `@hookform/resolvers`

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
- `pnpm db:seed` — **Deferred until Phase 3** (exits with explicit notice until `Users` & env-configured Admin bootstrap are implemented)

---

## Current Limitations & Roadmap

- **Database Connection:** No live Supabase/local PostgreSQL credentials are configured in this checkout yet, so `pnpm db:migrate` and `pnpm test:integration` remain blocked until `DATABASE_URL`, `DIRECT_URL`, and `TEST_DATABASE_URL` are provided. Without a database, `GET /api/health/ready` honestly reports `503 DATABASE_UNAVAILABLE`.
- **Upcoming TDD Phases:**
  - **Phase 3:** User registration, login, JWT verification, role-based guards, admin bootstrap seed
  - **Phase 4:** Events CRUD, search/filtering, soft deletion, `add-seats`
  - **Phase 5–6:** Atomic ticket booking, historical price snapshots, concurrency tests, owner-only cancellation
  - **Phase 7–9:** Full SPA flows, Playwright E2E coverage, test reports, optional deployment

---

## My AI Usage

### AI Tools Used

- **ChatGPT:** Used during Phase 0 to draft planning documents (`docs/01`–`09` content baseline) and structure the master development prompt (`prompts/master-prompt.txt`).
- **Antigravity:** Used during Phase 0–1 to convert the engineering specifications into Markdown files, reconcile [phase-0.md](docs/phase-0.md), configure the pnpm workspace, shared packages, NestJS/Prisma/Next.js foundation, and implement the initial `health`, `health/ready`, and frontend connectivity status via TDD.

### Verification Performed

- Checked npm package dist-tags and peer dependencies to select compatible stable versions (Node `24.18.0`, Prisma `7.10.1` instead of `8.0.0-rc`, NestJS `11.2.12` CJS for Jest compatibility, TypeScript `5.9.3`, Next.js `16.5.1`).
- Executed TDD Red-Green cycles for `GET /api/health`, `GET /api/health/ready`, and the frontend `HealthStatusCard` component, observing real failing runs before writing implementation code.
- Configured integration test safeguards in `apps/api/test/run-integration-tests.cjs` to prevent destructive runs against missing, development, or production databases.
