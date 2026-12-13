# AI session history

Original AI session logs for this assessment. Nothing is summarised, reordered or converted; only the redactions listed below were applied. Session 02 was re-exported on 13 Dec 2026 after the redesign, CI fixes and final checks.

| File | What it is |
| --- | --- |
| `master-prompt.txt` | The planning prompt the project started from. |
| `claude-code-session-01-2026-12-12.jsonl` | Claude Code session that built the first foundation (one JSON object per line, exactly as Claude Code stores it). |
| `final-upgrade-prompt-2026-12-13.txt` | The 13 Dec evening product-upgrade request (paraphrased in substance, no credentials). |
| `claude-code-session-02-2026-12-12-to-13.jsonl` | Claude Code session for the feature work: auth, events, bookings, redesign, CI fixes. |

## Redactions

Only what the assessment allows was replaced, with a visible marker:

- Credentials (database password and connection strings, secret values from the local `.env`): `[REDACTED_CREDENTIAL]`
- Personal email address: `[REDACTED_EMAIL]`
- Local machine paths: `<home>`, `<repo>`, `<workspace>`
- Embedded screenshot image data (base64, about 18 MB, not prompt text): `[image data omitted]`

Every line of each `.jsonl` file is still valid JSON after redaction.

## Not included

The planning conversation held in another AI tool before the repository existed is not in Claude Code's logs. It is not available to this repository (it was never exported), so it is not included; this is stated rather than reconstructed.
