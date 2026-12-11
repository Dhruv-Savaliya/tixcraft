# Tixcraft — Phase 0 Requirements & Review Record

Reviewed December 11, 2026. The [official assessment](https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view) governs the product, process and submission. The [official FAQ](https://drive.google.com/file/d/16K41vTQ96NzyTrzGdbOph4ecxp9UVBBF/view) confirms December 13 at 10:00 PM and treats CI/CD and deployment as bonuses. The [master prompt](../prompts/master-prompt.txt) supplies the year (2026) and IST timezone, and the nine planning specifications (`01`–`09`) in `docs/` capture the detailed baseline.

> **Repository status:** Fresh checkout on branch `main` with no commits yet and only `docs/` and `prompts/` untracked. Application code (`apps/api`, `apps/web`) has not been implemented yet; all feature statuses below are `Pending` or `Planning`.

---

## Specification index

| Doc | Title | Focus |
|---|---|---|
| `01` | [Product Requirements](01-product-requirements.md) | Problem statement, scope, `FR-01`–`FR-06`, `BR-01`–`BR-07`, deliverables |
| `02` | [Design Requirements](02-ui-ux-design-requirements.md) | UI/UX tokens, routes, user journeys, interaction states, accessibility |
| `03` | [System Design](03-system-design-and-architecture.md) | Modular monolith, NestJS + Next.js SPA + Prisma + PostgreSQL, security |
| `04` | [Database Design](04-database-design.md) | Schema, constraints, indexes, locking, transactional invariants, defaults |
| `05` | [API Requirements](05-api-requirements-and-contracts.md) | All 11 endpoints, DTOs, search filters, error codes, acceptance mapping |
| `06` | [TDD & Delivery Playbook](06-tdd-git-ai-and-submission.md) | Git/AI rules, commit trailers, test slices, 11–13 Dec plan, submission |
| `07` | [Requirements Traceability](07-requirements-traceability-and-test-plan.md) | Feature/safeguard matrix (`Q-01`–`Q-04`), delivery gates (`G-01`–`G-08`), build order |
| `08` | [Scalability & Reliability](08-scalability-and-reliability.md) | Workload math, scaling layers, peak-traffic locking, cursor pagination, load test plan |
| `09` | [Human Understanding & Engineering Discussion](09-human-understanding-and-engineering-discussion.md) | Study companion, walkthroughs, interviewer drills and rehearsal |

---

## Traceability

Paths are proposed. Each HTTP path below has the prefix `/api`. Expected evidence describes future checks.

| ID | Official requirement | Engineering proposal | Location | Expected evidence | Status | Open decision |
|---|---|---|---|---|---|---|
| `A1` | `POST /auth/register` and `POST /auth/login`, token authentication | Unique lowercase email, bcrypt, expiring JWT, `CUSTOMER`-only registration, env-seeded admin (`01`, `03`, `05`) | `apps/api/src/auth`, `users` | Register then log in; reject duplicate email, wrong password, role injection, missing/invalid/expired JWT | Pending | Password length/complexity rules and JWT lifetime |
| `E1` | Admin `POST /events` and `PUT /events/:id`, unique event code on both paths | Trim + uppercase `eventCode`, DB uniqueness; `PUT` excludes direct seat overwrites (`04`, `05`) | `apps/api/src/events`, `prisma` | Reject conflicting creates/edits, allow unchanged code on same event, reject customer writes (`403`) | Pending | Confirm whether `PUT` should reject or allow seat edits; field length limits |
| `E2` | Admin `DELETE /events/:id` | Soft delete (`deletedAt`); hide from discovery, block new bookings/edits, preserve history and reserve code (`04`, `05`) | `apps/api/src/events` | Deleted event disappears and rejects new bookings (`409 EVENT_UNAVAILABLE`); existing history survives | Pending | Confirm soft-delete semantics and code-reservation policy |
| `E3` | Protected `GET /events` and `GET /events/search`, upcoming events and five filter dimensions | `AND` filters (`name`, `venue`, `category`, `dateFrom`/`dateTo`, `minPriceMinor`/`maxPriceMinor`), `startsAt > now`, keyset cursor pagination (`05`, `08`) | `apps/api/src/events`, `apps/web` | Exercise each filter and combination, reversed/invalid ranges (`400`), equal `startsAt` tie-breaker (`id`), last page | Pending | Freeze pagination amendment (`limit` 1–100, default 20, `X-Next-Cursor` header) |
| `E4` | Admin `POST /events/:id/add-seats` with `seats` | Positive integer increment under event lock; total capacity `<= 1,000,000` (available + confirmed) (`04`, `05`) | `apps/api/src/events` | Concurrent increments, overflow rejection (`400`/`409`), admin-only enforcement (`403`) | Pending | Confirm capacity cap (`1,000,000`) in README |
| `B1` | `POST /events/:id/book` with `tickets`, whole quantity >= 1, sufficient seats, future event, persisted booking and historical total | Lock event row in PostgreSQL (`SELECT ... FOR UPDATE`), verify `deletedAt IS NULL` and `startsAt > now`, compute INR paise snapshot, decrement + insert atomically (`03`, `04`, `05`) | `apps/api/src/bookings`, `prisma` | Two concurrent requests for 4 of 5 seats yield one `201`, one `409 INSUFFICIENT_SEATS`, 1 seat left; forced insert failure rolls back seat decrement (`Q-01`, `Q-02`) | Pending | Confirm INR paise (`0–1,000,000,000`) and `total <= 10^15` bounds |
| `B2` | `GET /bookings/me` returns caller's bookings | Derive `userId` from verified JWT; sort/paginate by `(booked_at, id)` (`05`, `08`) | `apps/api/src/bookings` | Two customers see only their own records including `CANCELLED` bookings and unchanged historic totals | Pending | Confirm exact sort order (ascending vs newest-first) for `/bookings/me` |
| `B3` | `POST /bookings/:id/cancel`, owner only, once, before start, restore quantity | Lock event then booking consistently; verify owner (even for admins), `CONFIRMED`, and `startsAt > now`; mark `CANCELLED` and restore seats once (`03`, `04`, `05`) | `apps/api/src/bookings` | Reject non-owner/admin (`403`), `startsAt <= now` (`409 EVENT_STARTED`), repeat/concurrent cancel restores once (`Q-02`); works on soft-deleted future event (`Q-03`) | Pending | Confirm eligible cancellation on soft-deleted events |
| `U1` | Responsive React SPA with HTML5, CSS3 and Tailwind, customer and admin flows | Client-driven Next.js App Router SPA, in-memory bearer token, refetch after mutations, 320 px+ responsive layouts (`01`, `02`, `03`) | `apps/web` | Registration/login, discovery/filters, booking, cancellation, all admin flows, disabled sold-out/started actions, 320 px mobile, keyboard nav, screenshots | Pending | Confirm Next.js SPA acceptability (React + Vite fallback) |
| `P1` | Real database, test-first history, clean code, fresh repository, transparent AI use | PostgreSQL + Prisma migrations, RED/GREEN/REFACTOR commits after Dec 10 7:56 PM IST, AI co-author trailers, original logs in `prompts/` (`06`, `07`) | `apps/api/test`, `prompts/`, Git | Inspect first commit timestamp, RED/GREEN diffs, AI trailers (`G-01`–`G-04`) and isolated DB tests | Planning | Confirm public AI-log privacy/redactions; obtain any external chat exports |
| `P2` | `README.md` with setup, screenshots, `My AI Usage`, test report and public repo or verified Git bundle | Clean-clone rehearsal, actual browser captures, actual test outputs, Google Form before Dec 13, 10:00 PM IST (`06`, `07`) | `README.md`, `reports/` | Follow `README.md` on clean clone, run migrations/seed/suites/builds, inspect bundle or public repo (`G-05`–`G-08`) | Pending | Verify Google Form fields and bundle upload hyperlink |

---

## Contract proposals consolidated from docs 03–08

- **Keys, types and monetary units:** UUID primary/foreign keys; `TIMESTAMPTZ` UTC instants compared on the server (`starts_at <= now` is started); `INTEGER` INR paise (`0–1,000,000,000`) for event ticket price; `BIGINT >= 0` (`<= 10^15` safe JSON integer) for booking total price snapshots so later event price updates never mutate historical bookings.
- **Database constraints and migrations:** Unique indexes on normalized lowercase `users.email` and trimmed uppercase `events.event_code`; `ticket_count > 0`, `seats_available >= 0`, `total_price_minor >= 0`, and `total capacity <= 1,000,000` enforced via versioned Prisma + custom SQL migrations.
- **Deletion and seat management:** Soft-delete events via `deleted_at` (excluded from `GET /events`, `GET /events/search`, new bookings, and admin updates; `event_code` reserved; existing history and pre-start owner cancellations preserved). Seat additions go through `POST /api/events/:id/add-seats` under an event row lock rather than `PUT /api/events/:id`.
- **Pagination and search:** Optional `limit` (`1–100`, default `20`) and opaque `cursor` over `(startsAt, id)` ascending for `GET /events` and `GET /events/search` (and keyset cursor for `GET /bookings/me`). Keep JSON array body; emit `X-Next-Cursor` only when more rows exist, expose via CORS, and return `400 VALIDATION_ERROR` for malformed cursors or invalid/reversed date/price ranges.
- **API error envelope:** Stable JSON shape `{ statusCode, code, message }` covering `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 DUPLICATE_EMAIL` / `EVENT_CODE` / `INSUFFICIENT_SEATS` / `EVENT_STARTED` / `ALREADY_CANCELLED` / `EVENT_UNAVAILABLE`, `429 RATE_LIMITED`, and generic `500 INTERNAL_ERROR`.

---

## Learning-gap tracker

| Topic | Evidence sought | State |
|---|---|---|
| Registration | Explain a first observable success and an attempted admin registration | Awaiting Dhruv's reasoning |
| Inventory | Explain a possible interleaving of two requests for the same seats | Awaiting Dhruv's reasoning |
| SPA and API | Trace a protected request and identify which component enforces permissions | Awaiting Dhruv's reasoning |
