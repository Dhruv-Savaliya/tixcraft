# CLAUDE.md — Tixcraft

Event ticket booking system for the Incubyte assessment (deadline 13 Dec 2026, 10 PM IST). pnpm monorepo: NestJS API + Next.js SPA + shared contracts. Read [claude-context.md](claude-context.md) for current state, decisions and open work.

## Non-negotiable rules

- **Genuine TDD.** Write the failing test, run it, see it fail, commit it (`test(scope): ...`), then implement (`feat|fix(scope): ...`), rerun, commit. Never fake results or skip tests. Report real pass counts.
- **Commit trailer on every AI-assisted commit**, exactly:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
- **Small descriptive commits**, Conventional Commits style. Never commit `.env`, certs, tokens or local paths. Commit only when asked.
- **Never run destructive tests against the development database.** Integration tests run only through `apps/api/test/run-integration-tests.cjs`, which requires an isolated `TEST_DATABASE_URL` (name contains "test").
- **Never print or expose secrets** (`apps/api/.env`, `apps/api/certs/`). Do not put credentials in commits, logs or README.
- **No unnecessary architecture or infra changes.** Prefer the existing stack. No new dependency without a reason.
- Preserve AI history in `prompts/` (redact credentials/local paths only).

## Working protocol

1. **Docs first.** Before any module, read the relevant `docs/` specs (`01` PRD, `02` UI, `03` architecture, `04` DB, `05` API, `06` TDD/Git, `07` traceability, `08` scalability, `phase-0.md` open decisions). Build only what the docs and the official assessment require.
2. **Module by module, test first.** Auth → Events → Search → Inventory → Booking → History → Cancellation, then UI. Per module: failing test → run (RED) → `test:` commit → minimal implementation → run (GREEN) → `feat|fix:` commit → optional `refactor:`. Run lint, typecheck and `pnpm format` before each commit.
3. **Ask before hard decisions.** The purpose of this project is to show Dhruv's problem-solving and decision-making, so Claude must stop and ask (AskUserQuestion, with a recommendation and trade-offs) before choosing on: schema or migration changes, security or auth model, locking and concurrency strategy, API contract changes, new dependencies, anything in `phase-0.md` marked as an open decision, and any trade-off the docs leave open. Routine choices that follow the docs need no question.
4. **Record decisions.** Every decision goes in the Decisions section of [claude-context.md](claude-context.md) (what, why, alternative rejected) so Dhruv can explain it in the interview. Mark gaps in his understanding honestly.
5. **Explainability.** Keep code simple enough for Dhruv to explain without AI. After each module, summarise the request path (UI → guard → service → DB), what the tests prove and what could fail.
6. **Report real progress** after each module: tests run, actual counts, CI status, remaining work, blockers.

## Skills

Design and animation skills (Frontend Design, Impeccable, Emil Kowalski, GSAP, Three.js, UI UX Pro Max, cinematic scroll) are installed user-level in `~/.claude/skills`, outside this repo, so they never enter the assessment history. Claude should pick and apply the fitting skill automatically for any UI or design task: plan with `frontend-design`/`ui-ux-pro-max`, build, then review with `impeccable`/`emil-design-eng`. Keep the violet brand tokens and `components/ui/*`; skills must not add dependencies without asking (rule 3). Never commit `.claude/` or `skills-lock.json` (gitignored).

## Commands (run from repo root)

| Task                            | Command                                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Install                         | `pnpm install` then `pnpm db:generate`                                                                                    |
| Dev servers                     | `pnpm dev:api` (port 4000), `pnpm dev:web` (port 3000)                                                                    |
| Lint / types / format           | `pnpm lint`, `pnpm typecheck`, `pnpm format:check`                                                                        |
| API unit                        | `pnpm --filter @tixcraft/api test:unit`                                                                                   |
| API HTTP e2e (mocked DB)        | `pnpm --filter @tixcraft/api test:e2e`                                                                                    |
| API integration (real Postgres) | `pnpm test:integration` (needs `TEST_DATABASE_URL`)                                                                       |
| Web unit                        | `pnpm --filter @tixcraft/web test:unit`                                                                                   |
| Web e2e                         | `pnpm --filter @tixcraft/web test:e2e`                                                                                    |
| Migrate / seed admin            | `pnpm db:migrate` (deploy; `db:migrate:dev` only to author a migration), `pnpm db:seed` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) |
| Full build                      | `pnpm build`                                                                                                              |

After changing `packages/contracts`, run `pnpm build:contracts`. Run prettier before committing (`pnpm format`); CI fails on `format:check`.

## Architecture

- `apps/api` — NestJS 11 (CommonJS), Prisma 7 + `@prisma/adapter-pg`, JWT auth. Modules: `auth`, `events`, `bookings`, `database`, `common` (error filter, clock, exceptions), `health`.
- `apps/web` — Next.js App Router used as a client-driven SPA. Features in `src/features/*`, API calls in `src/services/*` via `authedRequest`, session in `src/lib/auth.tsx`.
- `packages/contracts` — shared response/error types. Money is integer INR paise.
- `docs/01–09` — specification; `docs/05` is the API contract.

## Backend conventions

- Domain errors: `throw new AppException(status, 'CODE', 'message')`; envelope is `{statusCode, code, message}`. Codes: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `DUPLICATE_EMAIL`, `DUPLICATE_EVENT_CODE`, `INSUFFICIENT_SEATS`, `EVENT_STARTED`, `ALREADY_CANCELLED`, `EVENT_UNAVAILABLE`.
- Inventory changes happen inside `prisma.client.$transaction` after `SELECT ... FOR UPDATE` on the event row (event first, then booking). Do not read-then-write outside a lock.
- Time rules use the injected `CLOCK`, never `new Date()` in business logic. `startsAt <= now` is started.
- Identity and role come only from the verified JWT. DTOs use `class-validator`; unknown fields are rejected.
- Pin `@nestjs/jwt` to v11 (v12 is ESM-only and breaks Jest/CJS).
- Test pyramid: mocked-Prisma unit specs (`src/**/*.spec.ts`), mocked HTTP e2e (`test/*.e2e-spec.ts`, use `createTestApp`), real-DB `test/*.int-spec.ts` (CI + isolated DB only).

## Frontend conventions

- Tailwind with CSS variables (`--tix-*`); brand violet `#6D28D9`. Reuse `components/ui/*`.
- Show API error messages as returned; never auto-retry mutations; refetch inventory after booking failures.
- 401 clears the session and redirects to `/login`. UI hiding is cosmetic; the API enforces rules.
- Dates display in IST, explicitly labelled. Prices via `formatInr`.
- Vitest tests live in `apps/web/tests`; `next/navigation` is mocked in `tests/setup.ts`.

## Gotchas

- Windows + Git Bash: LF/CRLF warnings on commit are harmless. Write files as UTF-8 when scripting with Python.
- This machine has no local Postgres or Docker; DB-backed tests are verified in GitHub Actions.
- CI logs need auth; failures of the integration step are surfaced as annotations.
- `apps/api/certs/` is gitignored; `.env` uses `DATABASE_SSL_CA_PATH=./certs/prod-ca-2021.crt`.
