# 06 — TDD & Delivery Playbook

> **Header:** `TIXCRAFT / ENGINEERING SPECIFICATION` · `06 • v1.0`  
> **Subtitle:** Repository initialization, test matrix, AI compliance and submission  
> **Status:** Planning baseline, not implemented. Official requirements are labeled `REQUIRED`; design choices and API details beyond the brief are proposed.

---

## 1 / Official Git and AI rules

- Fresh repo; first commit after assessment receipt (10 Dec 2026, 7:56 PM IST). No reuse/adaptation of earlier Incubyte katas, no copied solutions. No mandatory repository name or branch naming pattern.
- Frequent descriptive commits showing genuine Red-Green-Refactor, particularly backend. Write failing test before implementation, run it, commit it, then implement and rerun; refactor only if useful.
- Every AI-assisted commit, including planning, scaffolding, tests or debugging contributions, must include relevant AI co-author trailer(s). Document actual tool usage.
- Root `prompts/` contains every assessment AI session exactly as exported/saved, or permitted public share links. No summarizing, editing or conversion; only credentials, personal info and local paths may be redacted. If export unavailable, paste complete conversation and name tool. Preserve this planning chat as well.

### Initialize a newly created empty GitHub repository

Verified repository: `Dhruv-Savaliya/tixcraft`. Do not initialize again if you already cloned. Public visibility is required only if submitting a GitHub link; choose private + bundle if needed for privacy.

```bash
git clone https://github.com/Dhruv-Savaliya/tixcraft.git
cd tixcraft
git branch -M main
# Create .gitignore, README, docs and prompts safely first.
git status
git add README.md .gitignore docs prompts
git commit -F ../commit-message.txt
git push -u origin main
```

Create `../commit-message.txt` outside the repository. Example contents (use actual tool names and actual work; two blank lines before co-author trailer as requested):

```text
docs: define assessment scope and development plan

Used ChatGPT to draft planning documents; reviewed requirements.


Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Verify trailer appears in `git log -1 --format=%B`. Add trailers for every contributing AI tool; do not attribute tools you did not use. Never fabricate history. Inspect `git diff --cached` before each commit.

---

## 2 / Test-first execution and quality gates

| Test slice | Minimum meaningful scenarios |
|---|---|
| Auth | Register/login, duplicate email, invalid DTO, role injection, JWT expiry/invalid signature. |
| Events | Admin permissions, event fields, unique code on create/update, upcoming-only list, all filters, delete, add seats. |
| Book | Valid reservation, quantity `0`/`-1`/`1.5`/exceeds stock, sold out, started event, price snapshot, missing event. |
| Cancel | Owner before start, non-owner, already cancelled, event started, exactly once stock restoration. |
| DB integration | Parallel bookings, parallel cancellation, rollback on insert failure, unique/foreign-key/check constraints. |
| Frontend / E2E | Auth, filters, booking, cancel, admin create/update/delete/add seats, mobile and error states. |

### Example real commit sequence

```text
test(bookings): reject quantity above available seats   # RED
feat(bookings): enforce available seat limit           # GREEN
refactor(bookings): clarify quantity validation        # optional
```

Run each test before and after the change. Add AI trailers when applicable. Use Jest/Supertest for NestJS, real PostgreSQL for transaction tests; optional frontend Vitest and Playwright. Report actual suite results and coverage; never invent pass counts. CI should pass on final branch; a deliberate RED commit may fail CI until next GREEN.

### Work plan (11–13 Dec)

| Date | Deliverables |
|---|---|
| 11 Dec | Fresh repo, decisions, auth/events/booking tests and implementation; inventory integrity first. |
| 12 Dec | React UI, all API integrations, admin and customer flows, integration tests. |
| 13 Dec | Refactor, test report, README/screenshots, CI/deploy if time, review prompts, clean clone, submit before 7 PM target. |

---

## 3 / Submission and independent review

### Required deliverables

- Public GitHub repository link OR Git bundle link; Google Form submission by 13 Dec 2026 at 10 PM IST.
- `README.md`: project explanation; exact frontend/backend setup and run instructions; database/migration/seed steps; screenshots; detailed section titled `My AI Usage` (tools, actual usage, impact/reflection).
- Test report showing actual test results; original AI history in `prompts/` or allowed links; meaningful Git history. Optional live link and CI/CD.

### Git bundle alternative

```bash
git status
git bundle create Dhruv-Savaliya.bundle --all
git bundle verify Dhruv-Savaliya.bundle
```

Official command uses `<your-full-name>.bundle`. Commit everything intended before bundle creation; do not commit the bundle itself. The retrieved PDF text shows an upload-link placeholder; confirm actual upload link in original PDF or submission form.

### Final verification checklist

- Clone into a new directory and follow `README`; run migrations, seed, both apps, tests and production builds. Check all 11 endpoints and full UI flow.
- Review all tracked files and Git history for secrets, personal data and local paths; do not expose live admin credentials. Preserve original AI exports except permitted redactions; inspect share links for unrelated personal content.
- Explain code without AI: trace one request `UI -> guard -> service -> DB`; demonstrate a RED/GREEN test; explain price snapshots, concurrency, transaction rollback, trade-offs and failure handling.

### Official submission links

- Google Form: https://forms.gle/DJWQjkLJSkimkq5RA

### Source of truth

- Official assessment: https://drive.google.com/file/d/1x8nSpj2sd33phGl0xCqrxhf4jz1_SXQr/view
- Official FAQ: https://drive.google.com/file/d/16K41vTQ96NzyTrzGdbOph4ecxp9UVBBF/view

---

*Dhruv Savaliya | Incubyte assessment | Planning draft • 11 Dec 2026*
