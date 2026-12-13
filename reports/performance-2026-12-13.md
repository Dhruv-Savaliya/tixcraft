# Front-end performance: before and after the UI redesign

Measured 13 Dec 2026 on a Windows laptop, Microsoft Edge (Chromium) driven by Playwright, production builds
(`next build` + `next start`), 390x800 mobile viewport, cache cold per run, API mocked locally so the numbers
show front-end behaviour only (no network or database time). Median of 9 runs per page.

- **Before:** commit `e9858ea` (before the theme, landing, calendar and mobile-sheet work).
- **After:** this branch after the polish and layout-shift fix.

| Page      | Metric                        | Before | After  |
| --------- | ----------------------------- | ------ | ------ |
| /         | Cumulative Layout Shift (CLS) | 0.338  | 0.018  |
| /events   | CLS                           | 0.338  | 0      |
| /bookings | CLS                           | 0.338  | 0      |
| /         | First contentful paint        | 136 ms | 124 ms |
| /events   | First contentful paint        | 152 ms | 148 ms |
| /bookings | First contentful paint        | 88 ms  | 88 ms  |

CLS under 0.1 is "good"; 0.338 was "poor".

## What changed CLS

A first measurement of the redesigned build showed CLS 0.563 on `/events`. Layout-shift sources showed two causes:

1. The nav links appear only after the session is restored, which grew the header by 8 px and pushed the page.
   Fix: the nav reserves its height (`min-h-11`).
2. The events and bookings pages rendered nothing until the session was ready, so when the list arrived the
   footer was pushed down from inside the viewport. Fix: render the loading placeholder immediately and reserve
   most of the viewport height for it.

A test (`tests/events-browser.test.tsx`, "reserves the list area...") covers the second fix.

## What these numbers do not say

- Paint times here are all roughly 90-160 ms because the server is on localhost and the API is mocked. They show
  no meaningful change; do not read the small differences as a speed-up.
- Cold-start and database latency are not covered (earlier measurement: cold DB connect about 276 ms, warm query
  about 25 ms, one bcrypt hash about 84 ms).
- JavaScript transferred per page varied between runs (about 150-250 kB median) because Next loads route chunks
  lazily; it is not a reliable before/after figure and is left out of the table.
- One machine, one browser, no network throttling.
