# 03 — System Design

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `03 • v1.0`  
> **Subtitle:** Architecture, module boundaries, security and operational design  
> **Status:** Planning baseline, not implemented. Official requirements are labeled `REQUIRED`; design choices and API details beyond the brief are proposed.

---

## 1 / Architecture decision

Proposed modular monolith: Next.js (client-driven React SPA) calls a standalone NestJS REST API; NestJS owns authentication, authorization, validation, domain rules and persistence. Prisma connects to PostgreSQL (Supabase). Prefer a simple pnpm workspace and minimal dependencies.

```text
Customer / Admin browser
   | HTTPS, JSON, Bearer JWT
   v
Next.js React UI (client navigation + data fetching)
   | API calls
   v
NestJS guards -> DTO validation -> controller -> service
   | Prisma transaction / queries
   v
PostgreSQL (constraints, rows, indexes)
```

### Module responsibilities

| Module | Responsibility |
|---|---|
| Auth / Users | Register/login; bcrypt password hashing; JWT sign/verify; trusted role; admin seed. |
| Events | Create/update/delete, search, available seats, unique event code, admin checks. |
| Bookings | Book/cancel transaction, ownership, time boundary, price snapshot; list mine. |
| Database | Prisma client, schema, migration, seed and transactional data access. |
| Common | Validation pipe, guards, stable error envelope, request logging. |
| Web | React pages and feature components, API client, auth state, mutation handling. |

### Security defaults (proposed)

- Public registration always customer; seed an admin using environment-provided credentials, not hardcoded passwords. JWT expiration, strong secret, signature/expiry verification and backend role checks.
- For simple SPA use in-memory bearer token; refresh requires login. If persistent login is introduced, design secure `HttpOnly` cookie and CSRF defense explicitly. No tokens in logs.
- HTTPS in deployment; CORS allowlist; rate limit auth endpoints; whitelist DTOs and reject unknown fields; never expose password hashes. Keep database credentials server-only.

---

## 2 / Reliability and design decisions

### Booking and cancellation sequence

- **Book:** validate quantity; authenticate; lock event row in transaction; verify not deleted, future start and stock; capture price; decrement; insert booking; commit. Roll back on error.
- **Cancel:** authenticate owner; transaction locks event then booking consistently; verify confirmed status and event start time; conditionally mark cancelled; increment seats exactly once; commit. Repeat requests fail without mutation.
- All operations modifying inventory use consistent locking/order. Use a real PostgreSQL integration test with two simultaneous requests. Do not rely on UI, in-memory checks or a plain read-then-write.

### Operational design

| Concern | Proposed approach |
|---|---|
| Local setup | Root scripts; `.env.example`; migrations; admin seed; separate test DB; exact prerequisites in `README`. |
| CI | Install locked dependencies, lint/typecheck, unit and DB integration tests, builds; optional Playwright smoke. |
| Deployment | Next.js frontend on Vercel; NestJS on Render; Supabase DB; verify CORS and environment settings. Optional. |
| Observability | Request ID, status and sanitized error logs; health check optional; never log secrets. |
| Failure handling | Stable 4xx errors; generic 500 response; rollback; no automatic booking mutation retries. |
| Scope trade-offs | No microservices, cache or message queue; modular monolith reduces complexity for short deadline. |

### Architecture decisions to defend

Why PostgreSQL: relational integrity and transactions. Why NestJS: modular services and guards. Why Next.js: familiarity and React component model; SPA constraint still needs validation. Why Prisma: typed data access and migrations; transaction behavior must be understood, not assumed.

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view
- Official FAQ: https://drive.google.com/file/d/16K41vTQ96NzyTrzGdbOph4ecxp9UVBBF/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
