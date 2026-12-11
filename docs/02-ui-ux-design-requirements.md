# 02 — Design Requirements

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `02 • v1.0`  
> **Subtitle:** UI/UX specification, user journeys and responsive behavior  
> **Status:** Planning baseline, not implemented. Official requirements are labeled `REQUIRED`; design choices and API details beyond the brief are proposed.

---

## 1 / Design direction

Tixcraft: clean, premium event discovery with restrained violet accents, clear ticket availability and accessible interaction. Prioritize task completion over decorative animation. Brand and palette are proposed, not official.

| Token | Proposed value / use |
|---|---|
| Background / surface | `#F8FAFC` / `#FFFFFF`; dark optional `#0B0F19` / `#151C2C` |
| Text / muted | `#172033` / `#475569`; verify contrast in both themes |
| Primary / feedback | `#6D28D9`; success `#166534`; error `#B91C1C`; never use color alone |
| Typography | System sans; 28–32 px headings, 16 px body, 14 px supporting text |
| Layout | Responsive grid: 1 card mobile, 2 tablet, 3 desktop; 8 px spacing rhythm |

### Navigation and screen inventory

| Screen / route (proposed) | Required behavior |
|---|---|
| `/register`, `/login` | Labeled forms, validation, pending submit, generic login failure, redirect to events. |
| `/events` | Search + filters; event cards show code/name, venue, category, date/time, price and available seats. |
| Book dialog / sheet | Choose integer quantity; preview price; confirm, show result, refresh inventory; disable sold-out or started events. |
| `/bookings` | Current user only; confirmed/cancelled badges, quantity, historic total, booking time; cancel eligible only. |
| `/admin/events` | Table/card view; create/edit/delete dialogs; add seats form; confirm destructive actions; admin guard. |

### User journeys

Customer: register → login → discover/filter → choose tickets → confirm → view bookings → cancel. Admin: login → manage events → create/update/add seats/delete. All errors originate from the API and are displayed without losing valid form data.

---

## 2 / Interaction & design acceptance

| State | Expected UI behavior |
|---|---|
| Loading | Skeleton or progress; disable repeated submissions; avoid blank screen. |
| Empty events/search | Explain no results; clear filters or retry. |
| Sold out / started | Disabled Book button, explicit reason; API still enforces rule. |
| Booking conflict | Show current availability after rejection; refetch inventory; never claim success. |
| Cancellation | Confirm action; disable while pending; show cancelled status and refresh seats. |
| Unauthorized / expired | Redirect to login for 401; show access denied for 403; never rely on UI hiding controls alone. |
| Network / server failure | Clear recoverable error, retry reads safely; do not auto-retry booking mutation. |
| Admin validation | Inline field errors; duplicate code clear; explain removal from discovery; preserve history. |

### Responsive and accessible acceptance

- 320 px mobile through desktop: no horizontal overflow except intentional table scroll; mobile dialogs fit viewport; filter panel collapses.
- Keyboard navigation, visible focus, semantic headings, labels, error announcements, sufficient contrast and meaningful button names.
- Date/time display in user-friendly IST or explicitly labeled timezone; send ISO timestamps to API. Display exact INR amounts if INR adopted.
- Browser test journeys: registration/login, browse/search, booking and cancellation, admin CRUD and add seats, mobile viewport, error states.

### Proposed component ownership

Reusable primitives: `Button`, `Input`, `Select`, `Dialog`, `StatusBadge`, `Skeleton`, `ErrorNotice`. Feature components: `EventCard`, `EventFilters`, `BookingDialog`, `BookingList`, `EventForm`, `AddSeatsDialog`. Keep domain enforcement in backend; frontend only improves usability.

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
