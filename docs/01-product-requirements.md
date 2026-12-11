# 01 — Product Requirements

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `01 • v1.0`  
> **Subtitle:** Problem statement, scope, user stories and acceptance criteria  
> **Status:** Planning baseline, not implemented. Official requirements are labeled `REQUIRED`; design choices and API details beyond the brief are proposed.

---

## 1 / Product purpose

Build a full-stack Event Ticket Booking System that lets authenticated customers discover upcoming events, reserve tickets and cancel eligible bookings; administrators maintain event inventory. Success is correct, explainable behavior and genuine test-first development—not feature count.

### Scope and constraints

- **REQUIRED:** REST backend using an approved stack; persistent database; token-based authentication; React SPA with HTML5, CSS3 and Tailwind; responsive design.
- **PROPOSED:** Next.js App Router as client-driven React frontend, separate NestJS API, PostgreSQL hosted by Supabase and Prisma. Next.js is not named explicitly; verify acceptability if possible; Vite React is the fallback.
- **Out of scope:** payment processing, seat maps, QR codes, refunds, notifications, microservices and AI product features. Ticket booking is a reservation, not a paid transaction.

| ID / capability | Acceptance criteria |
|---|---|
| `FR-01` Register / login | Unique account; valid credentials issue token; bad credentials rejected; registration cannot grant admin. |
| `FR-02` Browse / search | Authenticated users see upcoming events; filters by name, venue, category, date range and price range. |
| `FR-03` Manage events | Admin creates, updates, soft-deletes events and adds seats; non-admin rejected by backend. Booking history preserved. |
| `FR-04` Book tickets | Positive whole-number quantity within available seats; future event only; persist confirmed booking and decrement seats. |
| `FR-05` My bookings | Only current user's bookings, showing event, quantity, total price, date and status. |
| `FR-06` Cancel | Owner only, before event starts, once only; mark cancelled and restore exactly reserved quantity. |

---

## 2 / Business rules & acceptance

| ID | Required behavior / verification |
|---|---|
| `BR-01` | Event has unique ID, unique event code, name, venue, category, date/time, price, available seats. Duplicate code on create/update rejected with clear error. |
| `BR-02` | Quantity ≥ 1, whole number, not greater than available seats. Invalid requests must leave seats unchanged. |
| `BR-03` | Past events cannot be booked. Proposed boundary: `startsAt <= now` is not bookable or cancellable. |
| `BR-04` | Every successful booking stores user, event, quantity, total at booking-time price, `bookedAt`, confirmed/cancelled status. |
| `BR-05` | Only booking owner can cancel before event starts; restore seats once, never delete booking record. |
| `BR-06` | Admin only adds seats; proposed positive integer increment and database nonnegative constraint. |
| `BR-07` | Proposed concurrency guarantee: simultaneous bookings never oversell; failure of booking insert rolls back seat decrement. |

### Quality and deliverables

- **REQUIRED:** test-first backend, frequent descriptive commits showing Red-Green-Refactor; meaningful tests and test report; clean code and SOLID; `README` with setup, screenshots and `My AI Usage`.
- **REQUIRED:** complete original AI session histories in `prompts/` or permitted share links; co-author all AI-assisted commits; fresh repo after assessment receipt; no plagiarism.
- **BONUS:** working live deployment and CI/CD. No invented coverage target; report actual results.

### Open decisions to record

Soft deletion with booking history, seat edits after reservations, case sensitivity of codes, currency, search matching and timezone are not defined by Incubyte. Proposed defaults appear in documents `03`–`04`. Confirm or explain these in `README`. No claim of implemented functionality until tests pass.

### Deadline and definition of done

Submission by 13 Dec 2026, 10 PM IST via official Google Form. All mandatory flows pass, clean clone runs, history is genuine, no credentials are tracked, and candidate can explain implementation.

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view
- Official FAQ: https://drive.google.com/file/d/16K41vTQ96NzyTrzGdbOph4ecxp9UVBBF/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
