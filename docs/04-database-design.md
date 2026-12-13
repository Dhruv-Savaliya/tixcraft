# 04 — Database Design

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `04 • v1.0`  
> **Subtitle:** Logical schema, integrity constraints, indexes and transaction rules  
> **Status:** Planning baseline, not implemented. Official requirements are labeled `REQUIRED`; design choices and API details beyond the brief are proposed.

---

## 1 / Entity relationship model

```text
USERS (1) -------- (N) BOOKINGS (N) -------- (1) EVENTS
Each booking belongs to one user and one event.
Cancelled bookings remain stored for historical integrity.
```

| Entity / field | Proposed PostgreSQL type and constraint |
|---|---|
| `users.id` | UUID primary key |
| `users.email` | `TEXT` unique, normalized lowercase |
| `users.name` | `TEXT` nullable display name; CHECK `chk_users_name_length` (non-blank, max 80). Migration `20261213190000_user_name`, additive. |
| `users.password_hash` | `TEXT` nullable (null = Google-only account); never returned. CHECK `chk_users_has_credential`: password hash or `google_sub` must exist. |
| `users.email_verified_at` / `google_sub` | `TIMESTAMPTZ` nullable; `TEXT` unique nullable (stable Google subject id). Migration `20261213200000_email_tokens_google`. |
| `email_tokens` | `user_id` FK (cascade), `purpose` enum `VERIFY_EMAIL`/`RESET_PASSWORD`, unique `token_hash` (SHA-256), `expires_at`, `used_at`. |
| `users.role` / `created_at` | Enum `CUSTOMER`/`ADMIN`; default `CUSTOMER`; `timestamptz` |
| `events.id` / `event_code` | UUID PK; normalized unique `TEXT` code |
| `events.name` / `venue` / `category` | `TEXT` not null; nonblank; category flexible or validated list |
| `events.starts_at` / `deleted_at` | `TIMESTAMPTZ`: required start, nullable deletion time; compare UTC instants. |
| `events.ticket_price_minor` | `INTEGER`, 0–1,000,000,000 INR paise (proposed) |
| `events.seats_available` | `INTEGER`, 0–1,000,000; enforce capacity under event lock |
| `bookings.id` / `user_id` / `event_id` | UUID PK; required foreign keys to user and event |
| `bookings.ticket_count` | `INTEGER > 0` |
| `bookings.total_price_minor` | `BIGINT >= 0`; exact price snapshot; serialize as safe JSON integer |
| `bookings.booked_at` / `status` | `TIMESTAMPTZ`; enum `CONFIRMED`/`CANCELLED`; default confirmed |
| `bookings.cancelled_at` | Optional `TIMESTAMPTZ`; useful for audit, not required |

### Indexes

Unique indexes on email and event code; event `starts_at` index for upcoming listing; `bookings(user_id, booked_at)` for My Bookings; `bookings(event_id)` for relationship checks. Add more only after query evidence.

---

## 2 / Integrity, migrations and race conditions

### Transactional invariants

- Available seats never negative; booking and decrement occur within same transaction. Cancellation status update and increment are atomic; repeated cancel restores nothing.
- Use event row locking with `SELECT ... FOR UPDATE` inside transaction (parameterized) or guarded conditional update with consistent snapshots. Verify event `starts_at` and ticket price inside transaction.
- Lock order for booking/cancellation/admin mutation must be consistent. Recheck booking ownership/status under lock. Soft-delete under event lock; exclude deleted rows from listings and bookings. Keep history; owner may cancel before start.
- Time boundary is `starts_at <= server now`. Inject clock into business logic for deterministic tests. Store timestamps with timezone and use ISO 8601.

### Ambiguities and chosen defaults

| Unspecified case | Proposed policy |
|---|---|
| Delete event with bookings (proposed) | Soft-delete event; hide from discovery and reject new bookings. Preserve history and allow eligible cancellations. Reserve its code. |
| Edit seats after bookings | Do not overwrite seats through normal event update; use add-seats. Initial seats on create; clarify if update must support seats. |
| Event code casing | Trim + uppercase, unique at database level; duplicate on update allowed only for same event. |
| Money and maximum values | INR paise. Price <= 1,000,000,000 paise; capacity <= 1,000,000 (available + confirmed tickets). Guard add-seats under event lock; total <= 10^15. |
| Admin bootstrap | Seed script with environment-supplied account; never allow public role elevation. |

### Migrations and tests

Commit versioned migrations, include database constraints (custom SQL migration if ORM schema cannot express checks). Never point automated tests at production. Test duplicate constraints, failed mutation rollback, simultaneous booking, double cancellation and historical price preservation against PostgreSQL.

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
