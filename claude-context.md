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

- **Redesign list, round 2 (13 Dec, user-approved):** (1) theme System/Light/Dark: `lib/theme.ts` + `ThemeSelector`, inline `<head>` script applies a saved choice before first paint (no flash), "system" removes the stored key so the OS decides; dark tokens live under `:root[data-theme='dark']` and `prefers-color-scheme` when not forced light. (2) Landing sections (steps, rules, FAQ accordion with real answers only) + footer; status card moved to `/status`. (3) Booking actions: copy booking id, `.ics` export (UTC start, no end time because the API has none; only confirmed upcoming bookings). (4) Mobile (<640px) filter drawer via `useMediaQuery`; `Dialog` is a bottom sheet with grab handle, safe-area padding, backdrop dismiss, slide-up (reduced-motion safe). No swipe-to-dismiss (no new dependency). (5) Measured CLS before/after: `reports/performance-2026-12-13.md`; fix = reserve nav height and render list placeholder before the session is ready. Rejected: Motion library and extra animation (no dependency without a reason); printable tickets and URL-synced filters not built (time).
- **Polish pass (impeccable skill):** header theme selector shares the brand row on phones; one action row per booking; landing "how it works" is a single ticket strip and rules are a plain list (avoids the identical three-card-grid look).

- **Deployment (13 Dec, user-requested):** backend on Render (`https://tixcraft-api.onrender.com`), frontend on Vercel. Decision: same-origin proxy via a Next rewrite (`API_PROXY_TARGET`, `src/lib/api-proxy.ts`) with `NEXT_PUBLIC_API_URL=/api` (relative paths now allowed; `//host` and `/\\host` refused). Why: `SameSite=Lax` refresh cookie is not sent cross-site between vercel.app and onrender.com, so direct calls would sign users out on reload. Alternative rejected: `SameSite=None` plus a custom domain (weaker CSRF posture, auth change, needs a domain). No backend or DB change. Consequence: Render sees Vercel's IP, so the per-IP auth rate limit acts site-wide (documented in README; fix would be a backend `trust proxy` change). Verified against the live API through a local production build.

- **Account, filter, ticket, stats (13 Dec):** nullable `users.name` (user-approved migration, CHECK non-blank and max 80). `POST /auth/change-password` verifies the current password, then in one transaction updates the hash and revokes all refresh tokens, returning a new session. Login always runs one bcrypt compare (dummy hash for unknown email) to remove the timing leak. `GET /bookings/me?status=` filter and `GET /admin/stats` (counts via `count`/`groupBy`). Frontend: security headers (no script-src, inline scripts), 60 s timeout, waking-server notice after 4 s. Email verification / forgot password: skipped by user decision (no provider); documented in README. Removed the empty `UsersModule`.
- **Outage lesson (13 Dec):** API code reading `users.name` deployed before the migration; login/register returned 500 until `prisma migrate deploy` ran. Apply additive migrations first; Render build command should end with `pnpm db:migrate`. Also a probe loop of mine created ~40 throwaway `live-*@example.com` accounts in the shared DB (cleanup SQL offered to user, not run).

- **Final upgrade (13 Dec, user-requested):** discovery + personalisation + booking confidence, no schema/API/auth change. Decisions and rejected alternatives are in `docs/10`: generated category artwork instead of an image column; client-side preferences (localStorage per user) instead of a server profile; quick filters are real API filters; no seat-hold or checkout timer claims; network/timeout/502-504 booking failures are an unknown outcome (no retry, link to My bookings) rather than an idempotency key (contract change). Web tests 136 → 174. Screenshots in `docs/screenshots/final/`. Gap in understanding to own: countdowns use the browser clock; "Picked for you" only sees the first loaded page.

- **Email + Google auth (13 Dec, user-requested brief):** Brevo REST (no SMTP: Render Free blocks it); `EmailToken` table (purpose enum, SHA-256 hash, `used_at`), claim by conditional `UPDATE ... WHERE used_at IS NULL`. Schema: `users.password_hash` nullable with CHECK that a password or Google id exists, `email_verified_at`, unique `google_sub`. Existing users remain unverified (no silent verification). Login is not blocked for unverified users because that would break the assessment's register-then-login contract; verification gates booking emails only. Google via `google-auth-library` (CJS; `openid-client` v6 is ESM-only and breaks Jest/CJS). State, nonce, PKCE verifier and link-initiator live in a signed 10 minute HttpOnly cookie (separate signing secret), so no server state. Matching email never merges accounts; link needs an authenticated session. Redirects are built from `APP_URL` only. Rejected: auto-merge by email (account takeover), blocking login until verified, SMTP. Gap: no unlink and no "set a password" for Google-only users.

## Open work (priority order)

1. Re-export Claude Code session 02 into `prompts/` (redacted) at the very end; ChatGPT planning chat must be supplied by the user.
2. Rotate the leaked Supabase DB password (user action) and update `apps/api/.env`.
3. Not built: printable tickets, URL-synced filters, swipe-to-dismiss sheets.
4. Final checklist: clean clone, README steps, secrets/history scan, explain-without-AI walkthrough (UI → guard → service → DB).

## Local environment notes

- Dev DB is Supabase (pooler, verified TLS via `./certs/prod-ca-2021.crt`). Treat it as non-disposable: no destructive tests, no truncation.
- `apps/api/.env` needs `JWT_SECRET` (≥ 32 chars). An empty secret makes the API crash at startup (symptom: web shows "API Offline").
- To see the app: `pnpm dev:api` and `pnpm dev:web`, then run `pnpm db:seed` once to create the admin.

## Frontend design skills

Design skills from the "9 Claude Skills for Websites" guide are installed user-level in `~/.claude/skills` (outside the repo, moved 12 Dec 2026). For UI work: plan first (Frontend Design), build, then review (Impeccable). Keep the existing violet brand tokens and component library; do not restyle unrelated screens.
