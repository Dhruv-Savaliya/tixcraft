# Test report — 13 December 2026

Every number below was produced by running the command shown. Nothing is estimated. Coverage was not measured and no coverage target is claimed.

**Commit under test:** `9b9f8c3` (and `.gitattributes` fix after it). **CI:** GitHub Actions workflow `CI`, job `quality-and-tests`, PostgreSQL 16 service container.

## Summary

| Suite                                                | Command                                                          | Where it ran                                          | Result                                                                                           |
| ---------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| API unit (Jest, mocked persistence)                  | `pnpm --filter @tixcraft/api test:unit`                          | Local + clean clone + CI                              | **97 passed**, 11 suites                                                                         |
| API HTTP e2e (Supertest, mocked persistence)         | `pnpm --filter @tixcraft/api test:e2e`                           | Local + clean clone + CI                              | **60 passed**, 8 suites                                                                          |
| Web unit/component (Vitest + RTL)                    | `pnpm --filter @tixcraft/web test:unit`                          | Local + clean clone + CI                              | **91 passed**, 16 files (re-run 13 Dec after the theme, landing, calendar and mobile-sheet work) |
| API integration (real PostgreSQL)                    | `pnpm test:integration`                                          | CI only (no local PostgreSQL on the author's machine) | **Passed** in CI                                                                                 |
| Browser journeys (Playwright, real API + PostgreSQL) | `pnpm --filter @tixcraft/web test:e2e`                           | CI only                                               | **5 tests passed** (1 smoke + 4 journeys)                                                        |
| Lint, typecheck, format check, production build      | `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build` | Local + clean clone + CI                              | Passed                                                                                           |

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
