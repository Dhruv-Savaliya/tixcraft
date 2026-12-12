# Claude context — Tixcraft (state as of 12 Dec 2026)

Living handoff for AI sessions. Rules and commands are in [CLAUDE.md](CLAUDE.md); the contract is in [docs/05](docs/05-api-requirements-and-contracts.md). Update this file when state changes.

## Goal

Complete a working Incubyte assessment: all 11 REST endpoints with validation, RBAC, transactions, no overselling; React SPA; genuine TDD history; README with test report and "My AI Usage"; AI history in `prompts/`. Submit by 13 Dec 2026, 10 PM IST (Google Form https://forms.gle/DJWQjkLJSkimkq5RA).

## Done (CI green on `main`)

- Auth: register/login (bcryptjs, JWT), `JwtAuthGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`.
- Events: create, update, soft delete, upcoming list, search (name, venue, category, date range, price range, ANDed), add-seats (capacity cap 1,000,000, row lock).
- Bookings: book (row lock, price snapshot, rollback), my bookings (with event summary), cancel (owner only, once, before start; returns 200).
- Admin seed: `pnpm db:seed` from `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
- Frontend: login, register, events browser + filters + booking dialog, my bookings + cancel, admin events (create/edit/delete/add-seats), nav with session.
- Measured tests: API unit 72, API e2e 34, web unit 26. Integration suite (real Postgres, concurrency, rollback) passes in CI only.

## Decisions (defaults chosen where the brief is silent)

- Soft-delete events; owners may still cancel eligible bookings of deleted events; code reserved.
- Event code trim + uppercase; category stored lowercase; email lowercase.
- Seats only change via add-seats (PUT does not overwrite seats).
- Money in integer paise; INR; display `₹` with `en-IN`.
- JWT kept in `sessionStorage` (not localStorage); no refresh tokens.
- `@nestjs/jwt` v11 and `bcryptjs` chosen for CJS/Jest compatibility and no native builds.
- **Auth sessions (13 Dec, user-approved):** 15-min access JWT held in memory only; 7-day single-use refresh token in an HttpOnly, SameSite=Lax cookie scoped to `/api/auth`, stored server-side as a SHA-256 hash. Rotation claims the old token with one atomic `UPDATE ... WHERE revoked_at IS NULL`; replaying a used token revokes its whole family. `/auth/refresh` and `/auth/logout` (extra to the 11 required routes) check `Origin` against `CORS_ORIGIN` (CSRF). Auth routes limited to `AUTH_RATE_LIMIT` (default 10) per IP per minute via `@nestjs/throttler` (429 `RATE_LIMITED`). Hashing stays bcryptjs (cost 10). Known gap: two tabs refreshing at the same instant look like reuse and sign out; no grace window yet.
- **Migration `20261212200000_refresh_tokens`** must be applied to the dev DB (`pnpm db:migrate`) before local login works; CI applies it to its own DB.
- **Events pagination (13 Dec, user-approved):** `GET /events` and `/events/search` take `limit` (1-100, default 20) and an opaque keyset `cursor` over `(startsAt, id)`; body stays an array, next cursor in `X-Next-Cursor` (exposed via CORS); bad cursor/limit = 400. All paging is server-side. Web uses shared `usePagedQuery` hook + `LoadMore` component (page size 12); reuse them for bookings. Event update/soft-delete now take the event row lock like booking/cancel.
- **Bookings (13 Dec):** book/cancel already met docs 04/05 (event row lock first, price snapshot, owner-only 403, exactly-once restore, cancel allowed on soft-deleted future events). Added server-side keyset pagination to `GET /bookings/me`: newest first (`bookedAt` desc, `id` desc), `limit` default 20, cursor + `X-Next-Cursor`, scoped to the JWT user only. Sort order newest-first is my default for the open item in phase-0; user may overrule. Web page size 10 via the shared `usePagedQuery` + `LoadMore`.
- **UI redesign (13 Dec, page by page):** identity = ticket stub (`.tix-ticket` notches + dashed tear in `globals.css`), tokens `--tix-*` (ink/violet; amber `--tix-marquee` only for low stock), Bricolage Grotesque + Instrument Sans via `next/font`. Done: shell/nav (aria-current, skip link), auth pages, events (ticket cards, collapsible filters), My Bookings, admin table, accessible Dialog (focus trap/return/scroll lock), home hero (+ status card). Playwright smoke now asserts the new home heading. Visual checks used Edge via Playwright `channel: 'msedge'` with mocked API routes (no Chromium download). Copy rules: reservation not payment ("Total at booking"), sentence case, errors say what to do.

## Open work (priority order)

1. Copy the Claude Code session export into `prompts/` after redacting credentials and local paths (not done yet).
2. README screenshots (need API + web running with seeded data).
3. Playwright journeys for booking, cancel and admin flows (only a foundation smoke test exists).
4. Auth rate limiting (`429 RATE_LIMITED`) — optional.
5. Final checklist: clean clone, README steps, secrets/history scan, explain-without-AI walkthrough (UI → guard → service → DB).

## Local environment notes

- Dev DB is Supabase (pooler, verified TLS via `./certs/prod-ca-2021.crt`). Treat it as non-disposable: no destructive tests, no truncation.
- `apps/api/.env` needs `JWT_SECRET` (≥ 32 chars). An empty secret makes the API crash at startup (symptom: web shows "API Offline").
- To see the app: `pnpm dev:api` and `pnpm dev:web`, then run `pnpm db:seed` once to create the admin.

## Frontend design skills

Design skills from the "9 Claude Skills for Websites" guide are installed user-level in `~/.claude/skills` (outside the repo, moved 12 Dec 2026). For UI work: plan first (Frontend Design), build, then review (Impeccable). Keep the existing violet brand tokens and component library; do not restyle unrelated screens.
