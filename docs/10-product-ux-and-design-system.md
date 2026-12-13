# 10 · Product strategy, UX psychology and design system

Written 13 Dec 2026 for the final upgrade. Everything below is a **design hypothesis to validate**, not a measured outcome: no user study or analytics were run.

## Honest scope note

The reference sites (DICE, Eventbrite, Ticketmaster, Airbnb, Luma, Awwwards, NN/g, Baymard, Netflix tech blog, WCAG 2.2) were not crawled in this session. Decisions below apply well-known principles those sources describe (progressive disclosure, recognition over recall, visible system status, clear price and rules before commitment, personalised ordering from explicit signals, contrast and target size). Nothing was copied from them. No reference images were attached to the prompt, so the visual identity builds on the existing ticket-stub idea and violet/ink tokens.

## Customer journey and the feeling each step aims for

| Step         | Goal             | What we built                                                                                                                                       | Principle (hypothesis)                                                          |
| ------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Landing      | Curiosity        | Real "Coming up" events (signed in), clearly labelled sample ticket, plain promises                                                                 | Show the product, not adjectives; honesty builds trust                          |
| Discovery    | Personal fit     | Quick filters (This weekend, Free), category chips from real data, optional "Picked for you", Saved, Recently viewed                                | Hick's law: few visible choices, one tap each. Recognition over recall          |
| Event card   | Anticipation     | Category artwork, countdown from the real start time, save toggle                                                                                   | Gestalt grouping (art, title, facts, price/action); visible status              |
| Booking      | Confidence       | Name, venue, IST date, countdown, unit price, availability, total, cancellation rule, no hold claims, unknown-outcome handling instead of blind retry | Error prevention, user control, clear feedback; Baymard-style no surprises      |
| Confirmation | Satisfaction     | Confirmation line with "View your ticket", ticket with status, countdown and reference                                                              | Peak-end: end on a clear, truthful success state                                |

## Decisions, with the user benefit and the alternative rejected

1. **No image columns.** Events have no image field. Adding one is a schema migration plus an upload or URL-trust problem on deadline day. We generate original per-category artwork (colour = category, small per-event variation) and say on the page that it is illustrative. _Rejected:_ stock photos (licensing, misrepresenting events), schema change.
2. **Personalisation is client-side and explicit.** Interests, saved and recently viewed live in `localStorage` per user id; nothing is sent to the API; reset is a real delete (events page and account page). Recommendations are a pure function: upcoming, bookable, chosen categories, soonest first. _Rejected:_ server-side profile (schema/contract change), "trending" or popularity (no real data, would be invented).
3. **Quick filters are real API filters.** This weekend (IST Sat 00:00 to Sun 23:59), Free (`maxPriceMinor=0`) and category go through `/events/search`, so pagination and results stay correct. _Rejected:_ hiding cards client-side (wrong with paging).
4. **Countdown, not a checkout timer.** "Starts in 3 days" uses the event's stored start time. There is no seat hold, so the UI never says seats are held or reserved for you; the dialog states seats come off sale only on confirm. The countdown uses the browser clock; the server remains the authority at booking time (`startsAt <= now` is started).
5. **Unknown outcome is not retried.** On network failure, timeout or 502/503/504 the dialog says the booking may or may not have gone through, hides Confirm and links to My bookings. Definite rejections (409 and so on) keep Confirm available. _Rejected:_ auto-retry or an idempotency key (API contract change).
6. **Ticket is a reference, not admission.** The booking id is shown with status and countdown and an explicit note that it is not a scannable code. No decorative QR.
7. **Saved/recent are snapshots without seat counts.** Seats are always re-read from the server; a snapshot opens the dialog with "Availability: checked when you confirm".

## Design system (implemented in code)

- **Tokens** (`apps/web/src/app/globals.css`): `--tix-bg/surface/tint/text/muted/primary/marquee/success/error/border/ring`, light and dark sets, System/Light/Dark selector, no flash on load. Amber is reserved for "running low".
- **Type:** Bricolage Grotesque (display) and Instrument Sans (body) via `next/font`.
- **Identity:** ticket stub (notches and dashed tear) on cards, bookings and the sample ticket.
- **Components** (`components/ui/*`, `components/category-art.tsx`, `features/events/*`): Button (primary/secondary/ghost), Field, Dialog (focus trap, bottom sheet on phones), StatusBadge (icon plus text, never colour alone), Segmented, Skeleton, LoadMore, ErrorNotice, CategoryArt, SaveButton, DiscoveryBar chips, Rail/RailCard, EventCard.
- **States documented in tests:** hover/active on buttons, `aria-pressed` on every toggle, disabled with reason (Sold out, Started), loading skeletons that reserve height (CLS), error with retry, empty states.
- **Motion:** only the 220 ms sheet slide, button press and link hover lift. All transitions collapse under `prefers-reduced-motion`. No scroll hijacking, no animation library.
- **Accessibility:** 44 px minimum targets on chips and save buttons, skip link, focus-visible ring, art is `aria-hidden` with the category also written as text.

## Not done (and why)

Figma file (no tool access, code is the source of truth); email verification, payments, seat holds (explicitly excluded, need dependencies); a per-event detail route (the booking dialog doubles as details; avoids a new API call); URL-synced filters; swipe-to-dismiss sheets; server-clock offset for countdowns.
