# 07 — Requirements Traceability

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `07 • v1.0`  
> **Subtitle:** Acceptance tests, evidence and implementation order  
> **Status:** Planning baseline • 11 December 2026 • All tests and delivery gates are pending. IDs below are proposed tracking labels, not official scoring criteria.

---

## 1 / Mandatory feature coverage

| ID / feature | Test cases (expected outcome) | Evidence |
|---|---|---|
| `FR-01` Auth | Register, login; duplicate email rejected; wrong password, missing/invalid JWT, role injection rejected. | Unit + API tests |
| `FR-02` List/search | Upcoming only; name, venue, category, date and price filters; combinations, reversed ranges, empty results. | API + UI |
| `FR-03` Admin | Create/update/delete/add seats; customer gets 403; duplicate event code rejected on create and update. | API + DB + UI |
| `FR-04` Book | Valid quantity decreases seats; 0, negative, fractional, excess and past event fail without mutations. | Unit + API + DB |
| `FR-05` My bookings | Only signed-in user's records; correct event, quantity, time, price and status. | API + UI |
| `FR-06` Cancel | Owner before start succeeds; non-owner, repeat and started event fail; exact seat restoration. | Unit + API + DB |
| `BR-04` Historic price | Book at original price; update event price; booking total remains unchanged. | DB + API |
| `UI-01` SPA | Registration/login, discovery, filters, booking, cancellation and admin forms; sold-out and started disabled. | Browser smoke + screenshots |

---

## 2 / Proposed production safeguards

| ID | Expected result | Evidence |
|---|---|---|
| `Q-01` Concurrency | Two buyers compete for last seats; total confirmed tickets never exceeds stock. | Real PostgreSQL test |
| `Q-02` Atomicity | Booking insert fails; stock unchanged. Double cancellation increments stock once. | Real PostgreSQL test |
| `Q-03` History | Soft-deleted event hidden; no new bookings; history retained; eligible cancellation works. | Integration test |
| `Q-04` Boundaries | UTC instant equality; invalid IDs, amount bounds and add-seat overflow rejected. | Unit + API tests |

---

## 3 / Delivery gates

| Gate | Required evidence | Status |
|---|---|---|
| `G-01` Fresh repo | First commit after 10 Dec 2026 7:56 PM IST; no reused kata or copied solution. | Pending |
| `G-02` Genuine TDD | Actual failing tests before features, passing tests after, refactor where useful; frequent commits. | Pending |
| `G-03` AI co-authorship | Every assisted commit includes correct trailer(s); no invented human-only claims. | Pending |
| `G-04` AI history | Every assessment session in `prompts/` or permitted share links; only allowed redactions. | Pending |
| `G-05` README | Project explanation, exact setup, frontend/backend instructions, screenshots, `My AI Usage`. | Pending |
| `G-06` Test report | Real commands, results, failures, coverage if measured; no invented counts. | Pending |
| `G-07` Submit | Public repo or verified bundle; Google Form before 13 Dec, 10 PM IST. | Pending |
| `G-08` Bonus | CI and live URL verified if included; never sacrifice required behavior. | Optional |

---

## 4 / Build order and review

Start with a small vertical slice: register/login, then event creation/list/search, then transactional booking and cancellation. Add UI progressively; run integration tests on a separate database. Freeze the API contract and document changes before connecting screens. Finish with clean-clone setup, actual test report, screenshots and submission.

---

## 5 / Questions to settle before implementation

- Confirm Next.js client-driven SPA acceptability; React + Vite is the fallback if the assessor requires it.
- Confirm proposed soft-delete semantics, code normalization and whether `PUT` should directly edit seats. Document assumptions if no clarification is available.
- Confirm public sharing of assessment-specific AI logs and redact only permitted material. Do not publish unrelated private conversations.
- Verify the actual Google Form fields and bundle upload hyperlink; no submission has been made.

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view
- Official FAQ: https://drive.google.com/file/d/16K41vTQ96NzyTrzGdbOph4ecxp9UVBBF/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
