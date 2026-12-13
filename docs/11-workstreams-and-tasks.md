# 11 · Workstreams and tasks (13 Dec 2026 final upgrade)

One owner worked all streams sequentially (agent delegation was not used: the streams share `events-browser.tsx`, so parallel edits would have conflicted and cold-started agents cost more than they saved).

| Stream           | Owner files                                                                 | Tasks                                                                                                | Status                      |
| ---------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------- |
| Product strategy | `docs/10`                                                                   | Journey, hypotheses, scope cuts                                                                      | Done                        |
| UX psychology    | `docs/10`                                                                   | Principle per decision, rejected alternatives                                                        | Done                        |
| Design system    | `globals.css`, `components/*`                                               | CategoryArt, SaveButton, chips, rails                                                                | Done                        |
| Frontend         | `features/events`, `features/home`, `features/bookings`, `features/account` | Discovery, personalisation, booking confidence, ticket, landing strip, profile reset                 | Done                        |
| Backend          | none                                                                        | No change by design: no schema, contract or auth change (see `docs/10` decision 1, 2, 5)             | n/a                         |
| QA               | `apps/web/tests`, `reports/`                                                | Red/green tests (+38 web tests, 136 to 174), screenshots light/dark desktop/mobile, CI                           | See `reports/test-report-*` |

Shared contracts and database: untouched, single owner.
