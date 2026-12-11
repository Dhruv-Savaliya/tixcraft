# 09 — Human Understanding & Engineering Discussion

> **Header:** `TIXCRAFT / ENGINEERING STUDY NOTES`  
> **Subtitle:** Incubyte Software Craftsperson Apprenticeship | Dhruv Savaliya | 11 December 2026  
> **Status:** Discussion notes • Planning baseline

A study companion to the eight Tixcraft documents. Use it as a hackathon-style whiteboard discussion: explain what you want to build, why your approach is appropriate, how it works, what can fail, and how you will verify it. Examples and interview answers are learning aids, not claims about completed code.

---

## The 60-second project explanation

Tixcraft is an authenticated event discovery and ticket reservation platform. Customers search upcoming events, book available tickets and cancel eligible reservations. Admins manage event information and seats. We propose a client-driven Next.js React frontend, separate NestJS REST API and PostgreSQL through Prisma. The database is the source of truth for inventory. We develop with genuine test-first commits, verify concurrency and document AI assistance honestly.

### Reading order

- `01` Product requirements — what and why
- `02` UI/UX — what the user experiences
- `03` System design — how requests flow
- `04` Database — what must remain true
- `05` API — how frontend and backend communicate
- `06` TDD, Git and AI — how we develop and submit
- `07` Traceability — how we prove completion
- `08` Scalability — how the design evolves

### How we discuss each change

Before: explain the requirement, propose an approach, identify alternatives and predict failure cases. During: write and run a failing test, implement the smallest useful change, read the diff and explain it. After: run tests, inspect persistent state, refactor if useful, discuss trade-offs and commit with accurate attribution. If you cannot explain something, mark it as a learning gap rather than pretending.

### Non-negotiable constraints

Deadline: 13 December 2026, 10 PM IST. Next.js is our proposed SPA approach; confirm acceptance if possible, with React + Vite as fallback. Live deployment and CI/CD are bonuses. No million-user performance claim without measurement. Preserve complete assessment AI sessions and co-author assisted commits.

---

## 01 / Product requirements

> Source: `01_Product_Requirements_PRD` — planning specification, not implementation evidence.

### What are we solving?

The product is a reservation system, not a payment platform. Two roles: authenticated customers discover, book and cancel; admins manage events and seats. Each successful booking must be stored, and inventory must stay correct.

### Team discussion: why and how

- **What is mandatory?** Register/login, browse/search upcoming events, admin CRUD and add-seats, book, view own bookings, cancel once before start. React SPA, persistent DB, token authentication and TDD.
- **What makes a booking valid?** Whole number ≥ 1, no more than available seats, active future event, confirmed record with booking-time total.
- **What is our scope decision?** No payment, refunds, assigned seating, QR code, notifications or microservices. Soft deletion and code normalization are proposed policies, not official requirements.
- **What should we clarify?** Event deletion with existing bookings, seat updates, currency and timezone. Document assumptions; do not silently change requirements.

### Walk through an example

A conference has 10 seats at ₹500. A customer books 2: 8 remain and a confirmed ₹1,000 record is created. A later price change to ₹600 must not alter that record. An eligible cancellation returns exactly 2 seats.

### Before and after implementation

- **Before:** write acceptance criteria for each `FR-01` to `FR-06` and `BR-01` to `BR-07`; distinguish required versus proposed.
- **After:** check happy path, invalid quantities, started events, ownership, unchanged state on rejection and historical records.

### Interviewer drill — easy to complex

- **Easy:** What is a PRD? A statement of the problem, scope, users, requirements and acceptance criteria.
- **Medium:** Why not add payment? It is not required and adds transaction and refund complexity.
- **Hard:** What if an admin deletes an event with bookings? Our proposal hides it, blocks new bookings, preserves history and allows eligible cancellations. Explain that policy and test it.

### Your turn — answer without AI

A user asks for partial cancellation. Is it currently supported? What requirements, data and tests would change? Explain before designing.

---

## 02 / UI/UX design

> Source: `02_UI_UX_Design_Requirements` — planning specification, not implementation evidence.

### What are we solving?

A beautiful interface is useful only when users can complete tasks correctly. Our proposed visual identity uses restrained violet accents, accessible typography and responsive event cards.

### Team discussion: why and how

- **What screens?** `/register`, `/login`, `/events`, booking dialog or mobile sheet, `/bookings` and `/admin/events`.
- **Why loading and error states?** A request is asynchronous. Show pending progress, prevent repeated clicks, preserve valid input and show recoverable errors.
- **Why disable Book?** Sold-out or started events should not invite invalid action. The API still checks every request because the UI is not a security boundary.
- **What makes it accessible?** Labeled inputs, keyboard support, focus, contrast, semantic headings and explicit status text. Proposed grid: one mobile, two tablet, three desktop.

### Walk through an example

The card shows 5 seats. While the customer chooses 4, someone else books 3. The API rejects the new request; the dialog explains insufficient seats and refreshes availability. It never displays a false confirmation.

### Before and after implementation

- **Before:** sketch mobile and desktop journeys; include loading, empty, error and success states.
- **After:** check 320 px width, keyboard use, 401 login redirect, 403 denial, conflict handling and all admin actions.

### Interviewer drill — easy to complex

- **Easy:** UI vs UX? UI is the interface; UX is the experience of completing a task.
- **Medium:** Why not trust frontend validation? Clients can be modified or bypassed, so backend rules are authoritative.
- **Hard:** What if a booking times out? Do not blindly retry a mutation. The result may have committed; reconcile through My Bookings and explain ambiguity.

### Your turn — answer without AI

Design the booking dialog on paper, including disabled, loading, stale stock and successful booking states. Explain exactly when the button becomes enabled.

---

## 03 / System design & architecture

> Source: `03_System_Design_Architecture` — planning specification, not implementation evidence.

### What are we solving?

Our proposed modular monolith keeps Auth, Events and Bookings in one NestJS API, with a separate client-driven Next.js React SPA. Prisma connects to PostgreSQL hosted on Supabase.

### Team discussion: why and how

- **Why separate frontend and API?** The assessment requires REST endpoints and React SPA. Separate ownership makes backend rules independently testable; a second deployment adds operational complexity.
- **What happens on a request?** Browser sends HTTPS JSON + Bearer JWT; guard verifies identity/role; DTO validation checks input; controller delegates; service enforces rules; Prisma queries/transaction; database persists.
- **What is dependency injection?** NestJS supplies a service or database dependency instead of callers creating it. This allows replacement in tests and separates responsibilities.
- **Security defaults?** Customer-only registration, env-seeded admin, bcrypt password hash, JWT expiry/signature, CORS allowlist, auth rate limit, sanitized logs. Proposed in-memory token means refresh requires login; persistent cookies would need explicit CSRF design.

### Walk through an example

`POST /api/events/:id/book` passes through the auth guard and DTO validation, then the booking service starts a transaction. PostgreSQL checks and changes inventory; API returns the saved booking. UI refreshes events and booking history.

### Before and after implementation

- **Before:** draw the request path and identify trust boundaries. Explain monolith, JWT, controller/service and validation.
- **After:** test guards and services, use real PostgreSQL for transactions, verify env setup, CORS, error mapping and clean builds.

### Interviewer drill — easy to complex

- **Easy:** What is a controller? It handles HTTP input/output and delegates business logic.
- **Medium:** Why use NestJS rather than only Next.js? Explicitly allowed backend, organized modules, guards and DI; separate REST boundary. Next.js SPA acceptance remains a question.
- **Hard:** How do you scale this without rewriting? Keep API stateless and modules decoupled; scale replicas and database based on evidence. Avoid premature microservices.

### Your turn — answer without AI

Trace the login request from a typed email through password verification to JWT response. Identify what happens on wrong password, expired token and database failure.

---

## 04 / Database design

> Source: `04_Database_Design` — planning specification, not implementation evidence.

### What are we solving?

Three entities: Users (1) → Bookings (many) ← (1) Events. Each booking belongs to one user and one event. Persistent constraints and transactions protect state, even if many requests arrive together.

### Team discussion: why and how

- **Why PostgreSQL?** Relations, foreign keys, uniqueness and transactional inventory updates suit this workload. MongoDB also supports transactions; the decision is fit, not impossibility.
- **Which fields matter?** User UUID, normalized unique email, password hash, role; event UUID, unique normalized code, `starts_at`, `price_minor`, `seats_available`, `deleted_at`; booking user/event FKs, quantity, `total_price_minor`, timestamp, status.
- **Why integer paise?** ₹500 = 50,000 paise; exact multiplication avoids floating-point errors. Proposed limits keep total ≤ 10^15 and JSON integer safe; `BIGINT` needs explicit serialization.
- **Why indexes and constraints?** Unique email/code prevent races. `starts_at` helps upcoming events; `(user_id, booked_at)` helps history. Check constraints prevent invalid values; migrations preserve reproducibility.

### Walk through an example

Two requests each want 4 of 5 seats. Lock the event row in one transaction; recheck time, price and stock; decrement and insert booking together. The other request waits and then fails. One seat remains. Cancellation locks consistently, marks cancelled and restores quantity only once.

### Before and after implementation

- **Before:** decide soft-delete, code normalization, UTC boundary, price snapshot and capacity bounds (1M seats proposed).
- **After:** test real database races, failed insert rollback, concurrent cancellation, uniqueness and history; never test against production.

### Interviewer drill — easy to complex

- **Easy:** Primary key vs foreign key? PK identifies a record; FK references another record.
- **Medium:** What is ACID? Atomicity, consistency, isolation, durability; both booking writes succeed or neither does.
- **Hard:** Why not read then update? Concurrent reads may see identical availability. Transaction plus row lock or guarded update is needed.

### Your turn — answer without AI

A cancellation and admin add-seats happen simultaneously. Which row should be locked, in what order, and what invariant must remain true?

---

## 05 / API requirements & contracts

> Source: `05_API_Requirements_and_Contracts` — planning specification, not implementation evidence.

### What are we solving?

An API is an agreement between frontend and backend. The 11 paths and their access restrictions are mandatory; JSON fields, status conventions and pagination details are proposed.

### Team discussion: why and how

- **Auth (public):** `POST /api/auth/register`; `POST /api/auth/login`.
- **Events (authenticated):** `GET /api/events`; `GET /api/events/search`. **Admin:** `POST /api/events`; `PUT /api/events/:id`; `DELETE /api/events/:id`; `POST /api/events/:id/add-seats`.
- **Bookings (authenticated):** `POST /api/events/:id/book`; `GET /api/bookings/me`; `POST /api/bookings/:id/cancel` (owner only).
- **Contract details?** JSON, UUID, ISO UTC time, integer INR paise, verified Bearer JWT. Search by name/venue/category/date/price; proposed `AND` filters, inclusive ranges, stable `startsAt`/`id` order. Never trust client `userId`/`role`.

### Walk through an example

`POST /api/events/:id/book` with `{"tickets":2}`. Success: `201` with booking ID, owner, event ID, ticket count, total, `bookedAt` and `CONFIRMED`. If stock is insufficient: `409 INSUFFICIENT_SEATS`, no state mutation. Use `400` invalid input, `401` unauthenticated, `403` forbidden, `404` missing resource, `429` rate limit, generic `500`.

### Before and after implementation

- **Before:** agree request/response/error shapes; check all 11 routes and role matrix. Scalability addendum proposes limit/cursor pagination with next cursor header; freeze amendment before coding.
- **After:** use Supertest to assert status, response and DB state. Test duplicate code, range validation, owner-only cancellation and price history.

### Interviewer drill — easy to complex

- **Easy:** `POST` vs `GET`? `POST` performs a creation/action; `GET` retrieves without changing server state.
- **Medium:** `401` vs `403`? `401` means missing/invalid authentication; `403` means authenticated but not permitted.
- **Hard:** Can `POST` safely retry after timeout? Not by default. A commit may already exist; future idempotency key should bind request fingerprint and saved result atomically.

### Your turn — answer without AI

Write a sample request and response for each endpoint from memory. Explain why an admin cannot cancel another user's booking under the official owner-only rule.

---

## 06 / TDD, Git, AI & submission

> Source: `06_TDD_Git_AI_and_Submission` — planning specification, not implementation evidence.

### What are we solving?

Incubyte evaluates how the solution was built. Test before implementation, make real descriptive commits and disclose AI assistance. Repository must be fresh; first commit after 10 Dec 2026, 7:56 PM IST.

### Team discussion: why and how

- **What is Red-Green-Refactor?** Write a test for a missing behavior, run and observe failure (RED), commit; write minimum implementation, rerun (GREEN), commit; improve structure if useful with tests passing.
- **What is a meaningful test?** Check externally visible behavior, not only lines executed. Use Jest/Supertest and real PostgreSQL tests for concurrency and rollback; UI tests where useful.
- **What is the AI rule?** Every assisted commit includes actual AI tool co-author trailer(s). Preserve every assessment session as original export or allowed link in `prompts/`; no edits except permitted credential, personal info and local-path redactions. If export unavailable, complete copy and tool name.
- **What goes in README?** Project overview, local frontend/backend setup, database migration/seed, screenshots, and exact heading `My AI Usage` with tools, uses and reflection. Include actual test report. Public GitHub or verified bundle; CI/deploy bonuses.

### Walk through an example

RED: `test(bookings): reject quantity above available seats`. GREEN: `feat(bookings): enforce available seat limit`. REFACTOR: clarify validation if needed. Add `"Co-authored-by: ChatGPT <AI@users.noreply.github.com>"` after required blank lines if ChatGPT contributed. Use a real commit message file and inspect `git log`.

### Before and after implementation

- **Before:** `git status`; `git diff --cached`; ensure secrets ignored and original chat export saved safely.
- **After:** run suite, record real results, inspect commit trailer, clean-clone setup. For bundle: `git bundle create Dhruv-Savaliya.bundle --all`; `git bundle verify Dhruv-Savaliya.bundle`.

### Interviewer drill — easy to complex

- **Easy:** Git vs GitHub? Git tracks version history; GitHub hosts repositories.
- **Medium:** Why may a RED commit fail CI? It intentionally contains a failing test. Final submitted branch should pass.
- **Hard:** How prove genuine TDD and honest AI use? Actual failing/passing runs, incremental commits, original logs and ability to independently explain changes. Never fabricate history.

### Your turn — answer without AI

Explain how you would reject a bad AI suggestion, revise the code and record the actual assistance. What must you redact before a public push?

---

## 07 / Traceability & test plan

> Source: `07_Traceability_and_Test_Plan` — planning specification, not implementation evidence.

### What are we solving?

Traceability connects each requirement to verification evidence. It prevents attractive UI or extra features from hiding a missing mandatory behavior. All delivery gates remain pending until actual evidence exists.

### Team discussion: why and how

- **What is a traceability matrix?** A mapping from requirement ID to acceptance criteria, test level and evidence. `FR-01` auth; `FR-02` browse/search; `FR-03` admin; `FR-04` book; `FR-05` own history; `FR-06` cancellation.
- **What types of tests?** Unit: isolated rules. API integration: real route/guard/validation. DB integration: transaction, constraints, concurrency. Browser: user journeys and responsive/error states.
- **Which risks have priority?** `Q-01` concurrency, `Q-02` atomicity, `Q-03` history after soft-delete, `Q-04` time/quantity/amount boundaries.
- **How decide done?** `G-01` fresh repo, `G-02` TDD, `G-03` AI coauthors, `G-04` AI history, `G-05` README, `G-06` report, `G-07` submit. `G-08` CI/live bonus. Evidence, not a checkbox alone.

### Walk through an example

`FR-06` requires owner-only cancellation before start once. Test valid owner, non-owner, repeated cancellation and time equality. Assert status AND seat restoration. Run two simultaneous cancellations and verify only one increment.

### Before and after implementation

- **Before:** derive positive, negative, boundary and concurrent scenarios from acceptance criteria.
- **After:** link real test files/commands/results, screenshots and Git commits. Verify fresh clone, all flows and Google Form fields. No invented pass counts or coverage.

### Interviewer drill — easy to complex

- **Easy:** What is regression testing? A test that protects an existing behavior after changes.
- **Medium:** Why can 100% coverage still miss bugs? Execution coverage does not prove good assertions, failure cases or concurrent behavior.
- **Hard:** Why use real PostgreSQL for race tests? Mocks do not reproduce row locks, transaction isolation or database constraints.

### Your turn — answer without AI

Make a four-column matrix for `FR-04`: requirement, test case, test type and actual evidence. Mark evidence pending until run.

---

## 08 / Scalability & reliability

> Source: `08_Scalability_and_Reliability` — planning specification, not implementation evidence.

### What are we solving?

One million accounts is not the same as one million concurrent users. Clarify workload, read/write ratio, popularity and latency requirements first. The addendum proposes incremental growth, not a guaranteed capacity.

### Team discussion: why and how

- **Estimate traffic?** 1M accounts × 10% daily active × 20 requests/day = 2M/day ≈ 23 RPS average; illustrative 10× peak ≈ 231 RPS. 1M concurrent with one request/10 sec = 100k RPS.
- **How scale the API?** CDN for static frontend, load balancer, stateless NestJS instances, shared JWT signing configuration, readiness checks and bounded database pool.
- **How scale the database?** Measure queries; use indexes and bounded pagination; short transactions; tune connections and scale resources. Optional Redis for reads/shared limits; replicas for stale-tolerant reads, not booking decisions.
- **What about flash sales?** 10,000 requests for 100 seats contend on one row. Use bounded admission/rate limit; future waiting room or per-event queue. Cache is not inventory authority. A queue entry is not a confirmed booking.

### Walk through an example

If 5 seats remain, two competing requests for 4 yield exactly one confirmed booking and 1 remaining seat. Booking uses primary DB. A timeout may hide a committed result; no blind `POST` retry. Future idempotency keys can help.

### Before and after implementation

- **Before:** choose baseline pagination, stateless API, indexes, connection budget, locking and sanitized logs. Redis/replicas/queues deferred unless justified.
- **After:** use dedicated nonproduction DB; ramp 10/50/100 virtual users; record RPS, p95/p99, errors, pool/lock waits. Example targets only: p95 read <300 ms, booking <800 ms, unexpected errors <1%; zero overselling.

### Interviewer drill — easy to complex

- **Easy:** Vertical vs horizontal scaling? More resources per server versus more server instances.
- **Medium:** Why not one DB connection per user? Requests share bounded pools; too many connections exhaust database resources.
- **Hard:** Why not cache seats as truth? Staleness can cause overselling; primary database transaction enforces inventory even across replicas.

### Your turn — answer without AI

Explain the difference between 1M registered and concurrent users. Then design a flash sale with 100 seats and 10,000 buyers without claiming unsupported capacity.

---

## Final / Team discussion & interview rehearsal

Use this page before every major feature and in a final hackathon-style walkthrough. Answer first without AI; then compare with actual code and tests.

### Whiteboard agenda (30 minutes)

- 5 min — Problem and scope: explain roles, mandatory flows and exclusions.
- 5 min — Architecture: trace one request from browser to database.
- 5 min — Database and API: draw entities, explain permissions, constraints and error responses.
- 5 min — TDD demo: show actual RED and GREEN commits and a concurrency test.
- 5 min — Production thinking: discuss timeout, inventory integrity, hot events and scale.
- 5 min — Reflection: explain AI use, mistakes, trade-offs, open decisions and next steps.

### Challenge questions: answer aloud

1. Why this framework combination rather than one framework? What is the cost?
2. What happens if the user modifies the role or ticket count in a request?
3. If two users book the last ticket at the same time, why can only one succeed?
4. If the booking insert fails after stock decrement, what happens?
5. How do we preserve history when an event price changes or the event is deleted?
6. How would you find the cause of a slow search request?
7. How would you safely change a requirement during a live technical interview?

### Decision log template

```text
Requirement: ______ | My proposed approach: ______
Alternative and trade-off: ______ | Failure case: ______
First failing test: ______ | Evidence after change: ______
AI assistance / verification: ______ | Remaining learning gap: ______
```

### Source documents and limits

These notes summarize Tixcraft documents 01–08 (the exact Word files reviewed).

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view
- Official FAQ: https://drive.google.com/file/d/16K41vTQ96NzyTrzGdbOph4ecxp9UVBBF/view
- Repository: https://github.com/Dhruv-Savaliya/tixcraft

Open issues: Next.js SPA acceptance, deletion/seat edit semantics, public AI history privacy and bundle upload link. No source code or actual test results were audited for this study guide. Keep assessment-related AI history and attribute assisted commits.

---

*Discussion notes • Planning baseline*
