# 05 — API Requirements

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `05 • v1.0`  
> **Subtitle:** REST contract, request/response definitions and error behavior  
> **Status:** Planning baseline, not implemented. Official requirements are labeled `REQUIRED`; design choices and API details beyond the brief are proposed.

---

## 1 / Contract conventions

All 11 paths and access rules are mandatory. Payload and status details are proposed where the assignment does not specify them. Base URL `/api`; JSON; `Authorization: Bearer <JWT>` on all protected routes; UUID resource IDs; UTC ISO 8601 timestamps. Monetary amounts are integer INR paise (e.g., `50000` = ₹500). Use exact safe integer ranges for all JSON amounts.

| Endpoint / access | Request → success |
|---|---|
| `POST /api/auth/register` *(Public)* | `{email,password}` → `201` `{id,email,role}`; role always `CUSTOMER`. |
| `POST /api/auth/login` *(Public)* | `{email,password}` → `200` `{accessToken,user:{id,email,role}}`. |
| `POST /api/events` *(Admin)* | Event create DTO → `201` Event. |
| `GET /api/events` *(Authenticated)* | No body; upcoming, non-deleted only → `200` `Event[]`. |
| `GET /api/events/search` *(Authenticated)* | Query filters (section 2) → `200` `Event[]`. |
| `PUT /api/events/:id` *(Admin)* | Event update DTO → `200` Event. |
| `DELETE /api/events/:id` *(Admin)* | No body → `204`; soft-delete, preserve booking history. |
| `POST /api/events/:id/book` *(Authenticated)* | `{tickets:2}` → `201` Booking; seats decrease. |
| `POST /api/events/:id/add-seats` *(Admin)* | `{seats:50}` → `200` Event; positive integer; total capacity <= 1,000,000. |
| `GET /api/bookings/me` *(Authenticated)* | No body → `200` `Booking[]` for current user. |
| `POST /api/bookings/:id/cancel` *(Owner)* | No body → `200` Booking; status `CANCELLED`; seats restored. |

### Additions after the original 11 endpoints (implemented)

| Endpoint / access | Request → success |
|---|---|
| `PATCH /api/auth/me` *(Authenticated)* | `{name}` (string, max 80; blank clears) → `200` `{id,email,role,name}`. |
| `POST /api/auth/change-password` *(Authenticated)* | `{currentPassword,newPassword}` (new 8–72 chars) → `200` fresh session; wrong current password or reuse → `400 VALIDATION_ERROR`; all other refresh tokens of the user are revoked. |
| `GET /api/admin/stats` *(Admin)* | No body → `200` `AdminStatsResponse`: events (total, upcoming, soldOut), bookings (confirmed, cancelled, ticketsSold, revenueMinor), customers. |
| `GET /api/bookings/me?status=CONFIRMED\|CANCELLED` *(Authenticated)* | Optional server-side status filter, combined with keyset pagination. |

`UserSummary` now carries `name: string | null`. Not built (documented limitation): email verification and forgot/reset password, which need an email provider, a verified sender and a reset-token table.

### Authentication additions: email, recovery and Google (implemented)

| Endpoint / access | Behaviour |
|---|---|
| `POST /api/auth/verify-email` *(Public)* | `{token}` → `200 {verified:true}`. Single use, 30 minute expiry; POST only so link scanners cannot consume it. Errors `400` `INVALID_TOKEN`, `TOKEN_USED`, `TOKEN_EXPIRED`. |
| `POST /api/auth/resend-verification` *(Public)* | `{email}` → always `200`; sends only if the account exists, is unverified and the last email is over 60 s old. |
| `POST /api/auth/forgot-password` *(Public)* | `{email}` → always `200` (no account enumeration). Password accounts get a 15 minute reset link; Google-only accounts get a notice with no link. |
| `POST /api/auth/reset-password` *(Public)* | `{token,newPassword}` → `200`; consumes the token atomically, replaces the hash, revokes every refresh token. |
| `GET /api/auth/google` *(Public)* | `302` to Google (code flow, PKCE S256, state, nonce). Sets HttpOnly `tix_oauth` (10 min, signed with a separate secret). |
| `GET /api/auth/google/callback` *(Public)* | Validates state, nonce, id-token audience/issuer/expiry and `email_verified`; sets the refresh cookie and `302`s to `APP_URL/auth/google/complete` (no tokens in URLs). Failures `302` to `APP_URL/login?error=CODE`. |
| `POST /api/auth/google/link` *(Authenticated)* | `200 {url}`; links Google to the signed-in account. Email match alone never merges accounts. |

`UserSummary` adds `emailVerified`, `hasPassword`, `googleLinked`. Login is **not** blocked for unverified users (assessment flow preserved); booking emails go only to verified addresses. Existing accounts stay unverified until they verify.

### Authorization

Server identifies current user from verified JWT; never accept `userId` or `role` from client to establish identity. Admin routes require `ADMIN`; cancellation requires actual booking ownership even for an admin. All non-auth routes require a valid token.

---

## 2 / Payload definitions and search

### Event DTO and response

```json
{
  "id": "<uuid>",
  "eventCode": "EVT-001",
  "name": "Tech Conference",
  "venue": "Ahmedabad",
  "category": "conference",
  "startsAt": "2027-01-15T12:00:00Z",
  "ticketPriceMinor": 50000,
  "seatsAvailable": 100
}
```

Create: all shown fields except server-generated `id`. `PUT`: require editable details (`eventCode`, `name`, `venue`, `category`, `startsAt`, `ticketPriceMinor`); no direct seat overwrite by proposed policy. Validate nonblank strings, future creation date (proposed), price 0–1,000,000,000 paise and whole seats 0–1,000,000. Normalize. Reject duplicates on create/update.

### Booking response

```json
{
  "id": "<uuid>",
  "userId": "<uuid>",
  "eventId": "<uuid>",
  "ticketCount": 2,
  "totalPriceMinor": 100000,
  "bookedAt": "2026-12-11T08:00:00Z",
  "status": "CONFIRMED",
  "cancelledAt": null
}
```

My Bookings may include a nested event summary for display. Booking total is captured at purchase/reservation time; later event price changes do not affect it. Cancellation changes only status/timestamp and inventory, not total. All example data is fictional.

### Search query contract

| Query parameter | Behavior (proposed) |
|---|---|
| `name`, `venue` | Case-insensitive substring match. |
| `category` | Case-insensitive exact match. |
| `dateFrom`, `dateTo` | ISO 8601 timestamps; inclusive bounds; reject invalid/reversed range. |
| `minPriceMinor`, `maxPriceMinor` | Inclusive integer bounds; reject negative/reversed range. |
| Combination | `AND` filters; upcoming and non-deleted only; sort `startsAt` ascending, `id` tie-breaker. |

---

## 3 / Error contract and endpoint tests

```json
{
  "statusCode": 409,
  "code": "INSUFFICIENT_SEATS",
  "message": "Not enough seats available"
}
```

| HTTP / code | Expected conditions |
|---|---|
| `400 VALIDATION_ERROR` | Missing/invalid fields, non-integer ticket count, invalid range, invalid UUID, negative seats. |
| `401 UNAUTHENTICATED` | Missing/expired/invalid token or invalid login credentials (generic response). |
| `403 FORBIDDEN` | Non-admin performs admin action; non-owner cancels. |
| `404 NOT_FOUND` | Valid ID but no matching event/booking. |
| `409 DUPLICATE_EMAIL` / `EVENT_CODE` | Unique constraint violation; no unintended writes. |
| `409 INSUFFICIENT_SEATS` | Requested tickets exceed current stock; seats unchanged. |
| `409 EVENT_STARTED` | Booking or cancellation at/after event start rejected. |
| `409 ALREADY_CANCELLED` | Repeated cancel rejected, no extra seats restored. |
| `409 EVENT_UNAVAILABLE` | Deleted event rejects new bookings or admin edits. |
| `429 RATE_LIMITED` / `500 INTERNAL_ERROR` | Auth rate limit / unexpected failure; no secrets or stack traces. |

### Acceptance test mapping

- **Auth:** successful login/register, duplicate email, wrong password, role injection, missing/invalid JWT.
- **Events:** all fields, admin access, duplicate code create/update, search each filter and combination, upcoming only, update and soft-delete with bookings; add seats valid and invalid.
- **Bookings:** valid quantity, zero/negative/fractional/excess, past event, price snapshot, mine-only, cancel owner/time/status; concurrency and rollback. Assert response AND database state.

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
