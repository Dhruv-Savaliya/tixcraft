# Test report — 13 December 2026

Every number below was produced by running the command shown. Nothing is estimated. Coverage was not measured and no coverage target is claimed.

**Commit under test:** `a8c6c53` (final counts below; CI green on `406ae73`, run for `a8c6c53` checked at hand-over). **CI:** GitHub Actions workflow `CI`, job `quality-and-tests`, PostgreSQL 16 service container.

## Summary

| Suite                                                | Command                                                          | Where it ran                                          | Result                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------- |
| API unit (Jest, mocked persistence)                  | `pnpm --filter @tixcraft/api test:unit`                          | Local + clean clone + CI                              | **107 passed**                                                       |
| API HTTP e2e (Supertest, mocked persistence)         | `pnpm --filter @tixcraft/api test:e2e`                           | Local + clean clone + CI                              | **77 passed**                                                        |
| Web unit/component (Vitest + RTL)                    | `pnpm --filter @tixcraft/web test:unit`                          | Local + clean clone + CI                              | **136 passed**, 25 files                                             |
| API integration (real PostgreSQL)                    | `pnpm test:integration`                                          | CI only (no local PostgreSQL on the author's machine) | **Passed** in CI                                                     |
| Browser journeys (Playwright, real API + PostgreSQL) | `pnpm --filter @tixcraft/web test:e2e`                           | CI only                                               | **Passed** in CI on `406ae73`; now 6 journeys incl. account settings |
| Lint, typecheck, format check, production build      | `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build` | Local + clean clone + CI                              | Passed                                                               |

Exact per-test counts for the integration suite are not quoted because the Actions logs need a signed-in session to read; the workflow step passed.

## What the real-database tests prove

These cannot be proven with mocks, so they run against PostgreSQL (files in `apps/api/test/*.int-spec.ts`):

- **No overselling:** 12 parallel bookings for 5 seats leave seats at 0 and never negative.
- **Atomicity:** a booking insert that fails (foreign key) rolls the seat decrement back.
- **Price snapshot:** changing an event price afterwards does not change an existing booking total.
- **Exactly-once cancel:** parallel cancellations restore seats once.
- **Constraints:** duplicate email and duplicate event code are refused by the database.
- **Authorization and history:** non-owner cancel is refused; soft-deleted events leave discovery but keep booking history.
- **Sessions:** refresh tokens are stored hashed, rotate on use, a replayed token revokes the whole family, 8 parallel refreshes with one token yield exactly one success.
- **Pagination:** events and bookings page through every row exactly once even when sort keys tie.

## Browser journeys (Playwright)

1. Anonymous visitors are redirected to log in; register, log in, session survives a page reload (refresh cookie), customers are denied the admin page, log out ends the session.
2. Duplicate registration and wrong password show the API's message.
3. `/`, `/events`, `/bookings` and `/login` fit a 320 px viewport without horizontal scrolling.
4. Full lifecycle: admin creates an event and a duplicate code is rejected; a customer cannot request more seats than exist, books 2 tickets (exact total), sees the booking, cancels it (seats return), then sells the event out; the admin adds seats and removes the event; the event leaves discovery while booking history remains.
5. Home smoke test: hero and live API status.

## Production verification (https://tixcraft-ruby.vercel.app, 13 Dec)

The same Playwright journeys were run against the deployed site (Vercel proxy to Render and Supabase) using dedicated test accounts and events created and removed by the tests: registration, login, reload persistence through the proxy, customer denied the admin page, book, cancel, sell-out, admin add seats and remove, status filter, ticket view, admin overview. First run 5/5 passed. A later run exposed the migration outage (below) and, after the fix, passed on rerun (lifecycle 59.9 s). The account journey found a real bug (saved display name empty after reload); it was fixed test-first (`6a22ad4`, `a8c6c53`) and is covered by a unit test; the final production run (after redeploy of `a8c6c53`) passed 4 of 6; the 2 failures were login redirects timing out while the site-wide auth limit (10 requests per minute per IP, shared by every visitor behind the Vercel proxy) was exhausted by the suite's own registrations and logins. They are a capacity limit, not a logic failure, and passed in earlier runs; raising `AUTH_RATE_LIMIT` on Render removes it. Also checked through the proxy: health, bad login 401, admin cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/auth`, rotation, replay 401, logout 204, foreign Origin 403, CORS allows only the Vercel origin.

**Incident:** API code reading `users.name` was deployed before its migration, so login and register returned 500 for about 12 minutes. Fixed by running `prisma migrate deploy`. Lesson: apply additive migrations before deploying code that reads them.

## Test-first evidence

`git log --oneline` shows 57 commits: 22 `test(...)` commits (written and run failing first) and 29 `feat/fix/refactor(...)` commits. Every Claude-assisted commit carries `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Reproduce

```bash
pnpm install --frozen-lockfile && pnpm db:generate
pnpm format:check && pnpm lint && pnpm typecheck
pnpm test:unit && pnpm --filter @tixcraft/api test:e2e
pnpm build
# needs an isolated database whose name contains "test":
TEST_DATABASE_URL=... pnpm test:integration
```

## Clean-clone check

A fresh `git clone` of `main` into an empty folder, then the steps above: install, Prisma generate, lint, typecheck, unit tests, API e2e and production build all passed. The format check initially failed on a Windows clone only, because Git converted files to CRLF; `.gitattributes` now forces LF.

## Known limits

- Integration and browser journeys were verified in CI, not on the author's machine.
- Screenshots in the README use sample data served by mocked API responses.
- No load test was run, so no throughput claim is made.

## Addendum: final upgrade (13 Dec, evening)

Measured locally on the final working tree:

| Suite                                                | Result                                                                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| API unit                                             | 107 passed (12 suites), unchanged                                                                     |
| API HTTP e2e                                         | 77 passed (11 suites), unchanged                                                                      |
| Web unit/component                                   | **211 passed**, 33 files (was 136; +75 new, including the evening public-discovery and redesign work) |
| `pnpm lint`, `pnpm format:check`, web `tsc --noEmit` | Passed                                                                                                |

New red-then-green tests: `discovery.test.ts` and `preferences.test.ts` (weekend window in IST, countdown, `startsAt <= now`, deterministic recommendations, per-user storage, reset, corrupt storage), `discovery-ui.test.tsx` (quick filters send the right API params, category chips, picks, saved, recent, reset), `booking-confidence.test.tsx` (everything shown before confirm, no "held" claims, one POST on double click, unknown-outcome handling with no retry, retry kept after a definite rejection), ticket status/countdown/honesty, landing strip (visitors trigger no protected call), profile reset. The RED runs were observed failing before each implementation commit (10 of 14 failed in the largest batch; the 4 passing were regression guards).

Browser screenshots: 40 full-page captures (visitor, customer, admin; light and dark; 1280 px and 390 px) in `docs/screenshots/final/`, taken in Microsoft Edge through Playwright against the Next dev server with mocked API responses.

**Not verified:** the Playwright journeys and PostgreSQL integration suite were not run locally (no database; running them against production would create accounts in the live database). They run in CI. Selectors in `journeys.spec.ts` were reviewed against the UI changes by reading, not by execution. No automated accessibility audit (axe) was run; contrast and target sizes were checked by eye and by token choice only. The production deployment of this change is checked after the push.

## Email and Google authentication (13 Dec, evening)

Unit: API 157, web 201 (new: mail service and templates, single-use tokens, verification, recovery, Google start/callback validation, account linking, booking emails, auth pages). API HTTP e2e 90. CI green on `ffbb752` including PostgreSQL integration. Production after deploy: endpoints answer correctly through the Vercel proxy (neutral responses, `INVALID_TOKEN` for bad links, Google redirect with PKCE/state/nonce and a HttpOnly Secure cookie, forged callback returns to `/login?error=`); browser journeys 6/6 passed (the booking lifecycle failed once while the shared 10-per-minute auth limit was exhausted and passed when re-run alone). Real Brevo delivery and a real Google consent screen were not exercised by the automated suite and must be checked by hand. Lighthouse was not re-measured for the new auth pages.
