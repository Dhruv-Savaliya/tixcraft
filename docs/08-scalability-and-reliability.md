# 08 — Scalability & Reliability

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `08 • v1.0`  
> **Subtitle:** Capacity planning, concurrency and progressive growth  
> **Status:** Proposed extension to documents `01`, `03`, `04`, `05` and `07`. Not implemented or benchmarked; no official million-user requirement.

---

## 1 / Define the workload before scaling

One million registered accounts is not one million simultaneous users. Ask about active users, requests per session, peak traffic, event popularity, geography, read/write ratio and latency targets.

| Illustrative assumption | Capacity estimate |
|---|---|
| 1M registered; 100k daily active; 20 requests/user/day | 2M requests/day ≈ 23 requests/sec average; illustrative 10× peak ≈ 231 requests/sec. |
| 1M concurrent users; 1 request/user/10 sec | 100,000 requests/sec, before retries or background traffic. Different architecture and budget. |
| Hot event: 10,000 requests for 100 seats | Contention on one inventory row, not simply total API throughput. Admission control may be necessary. |

---

## 2 / Evolution of architecture

Browser → CDN / Next.js → HTTPS load balancer → stateless NestJS replicas → connection pool → PostgreSQL primary. Optional Redis supports read caching and shared rate limits; optional read replicas serve suitable noncritical reads. Booking and cancellation always use the primary.

| Layer | Scaling decision |
|---|---|
| Frontend | CDN for static assets; optimized images; bounded API reads. Do not publicly cache private responses. |
| API | Stateless JWT verification; shared signing configuration; horizontal replicas and readiness checks. Avoid per-instance session/booking state. |
| Database | Indexes, connection budget, short transactions, query analysis; scale vertically first where justified. |
| Growth | Cache measured hot reads; add replicas or queue-based admission for flash sales only when evidence justifies complexity. |

---

## 3 / Booking consistency at peak traffic

Preserve all existing business rules. PostgreSQL is authoritative for inventory, prices and booking status. Cache values are display hints, never permission to book.

### Transaction pattern (existing design, now a scaling invariant)

Validate quantity and identity → begin transaction → lock event row → recheck active event, time, stock and price → decrement seats → insert confirmed booking → commit. Roll back both writes if either fails. Use a consistent lock order for cancellation and admin updates; recheck cancellation status under lock. Do not call external services while holding locks.

Example: 5 seats, two simultaneous requests for 4. Exactly one succeeds, the other receives `409 INSUFFICIENT_SEATS`, and 1 seat remains. The winner is not predetermined.

### Retry and overload policy

No blind automatic retries for booking `POST`s. A timeout may mean the server committed successfully. Optional future idempotency key: unique per user and operation, stored transactionally with request fingerprint and outcome; same key with different payload is rejected. Cancellation remains single-use. Use bounded retry/backoff only when the operation is safe.

For a flash sale, use bounded admission, rate limits and optionally a waiting room or per-event queue. Reject overload explicitly (`429`/`503`, `Retry-After` where appropriate). Do not present an accepted queue request as a confirmed booking. A queue does not replace the database invariant.

---

## 4 / Query and data access improvements

| Concern | Proposed addition |
|---|---|
| Pagination | Optional `limit` (1–100, default 20) and opaque `cursor` for `GET /events`, `/events/search` and `/bookings/me`. Keep array response; next cursor in header, expose header via CORS. UI traverses pages. Document this amendment before coding. |
| Indexes | Event `(starts_at, id)`; booking `(user_id, booked_at, id)`. Match filter/order with query plans. Consider trigram search only if substring searches become costly. |
| Pooling | Bound connections across all API replicas; reserve headroom for migrations and operations. Measure pool wait; use a deployment-compatible pooler configuration. |
| Caching | Defer Redis until needed. Cache only shared authorized event data, with TTL and invalidation after writes. Never cache booking ownership or use cached stock for authorization. |

---

## 5 / Delivery plan and evidence

| Stage | Work and acceptance |
|---|---|
| Assessment baseline | Implement required flows first; stateless API, bounded pagination, indexes, transaction safeguards, structured logs, environment configuration and genuine TDD. No Redis or microservices required. |
| Verification | Real PostgreSQL concurrency/rollback tests; test paging, filter combinations, JWT/roles and cancellation ownership. Add a small repeatable load script only after mandatory flows pass. |
| Growth after assessment | Measure bottlenecks, scale API instances, tune DB/pool; add shared rate limiter, CDN caching and Redis where justified. Use read replicas for stale-tolerant queries, not authoritative booking. |
| Large-scale operations | Capacity and cost plan; autoscaling, metrics/alerts, backups and restore drills, graceful shutdown and rollbacks. Evaluate waiting room, partitioning or service extraction only when needed. |

### Proposed test plan (not measured results)

Run against a dedicated test database and nonproduction environment. Start with 10, 50 and 100 virtual users; ramp gradually. Record requests/sec, p50/p95/p99 latency, error rate, CPU, database connections, pool wait and lock wait. Distinguish expected `409`/`429` from unexpected failures. Example targets: p95 reads < 300 ms and booking < 800 ms, unexpected errors < 1%; calibrate against chosen hosting. Zero overselling and exact inventory reconciliation are mandatory design invariants. Do not claim one-million-user support from a small benchmark.

### Interview response

I would clarify the traffic model, then scale the stateless API behind a load balancer. I would optimize and measure database queries, use pooling and introduce caching for read-heavy traffic. Booking stays transactional on the primary to prevent overselling. For hot events I would add bounded admission, and evolve to more complex infrastructure only when measurements justify it. I would validate capacity with realistic load tests, not claim that the system handles a million users without evidence.

### Scope and references

This addendum supplements Tixcraft v1 planning documents. Incubyte's official assessment requires a persistent database, reliable ticket workflows and genuine TDD, but does not specify million-user throughput. All infrastructure targets above are recommendations. Save this AI conversation and attribute any assisted commit.

- Assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
