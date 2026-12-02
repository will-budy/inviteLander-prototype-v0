# Architecture

## Goal

A visitor requests an invite. We verify their phone, collect structured answers, store them, create a Pipedrive
**Lead**, and post a Slack notification with the key fields. Nothing secret ever reaches the browser.

## Flow

```
1  POST /api/send-code    { phone }                    → Twilio Verify texts a 6-digit code
2  POST /api/verify-code  { phone, code }              → { token }   (HMAC-signed, 30 min, bound to the phone)
3  POST /api/submit       { phone, token, questionSet, answers, meta? }
                                                       → store → Pipedrive lead → Slack
4  POST /api/extra        { phone, token, name?, email? }   (optional; thank-you screen, sets that don't ask)
```

"Phone first" runs 1 → 2 → questions → 3. "Phone last" runs questions → 1 → 2 → 3. The server doesn't care
about the order; it only needs a valid token for the phone at step 3.

### Budy for Senior Living (no phone verification)

```
POST /api/lead   { questionSet: "senior-living", answers, meta?, website? }   → store → Pipedrive lead → Slack
```

The discovery-call intake has an optional phone and no code step, so it skips Twilio entirely. It is keyed by
lowercased email (`email:<address>`) instead of a verified phone, is stored with `verified: false`, and shares the
same store → CRM → Slack path as the verified flow. Because nothing proves who is submitting, it is guarded by a
honeypot field (`website`, hidden from people; if filled the API pretends success and stores nothing) and a stricter
per-IP limit (10/hour). `/api/submit` refuses this question set and `/api/lead` refuses the invite sets.
Add bot protection (e.g. Turnstile) before real traffic; a form with no phone gate is an easy spam target.

### Differences from the homepage form's contract

The homepage's `InviteSection.tsx` documents `submit { phone, code, linkedin }` and `extra { phone, name, email }`.
This prototype deliberately changes two things; fold them back into the homepage when it goes live:

1. **`verify-code` returns a token and `submit` carries it, not the code.** Twilio Verify approves a code once, so
   re-sending the code on `submit` can't be re-checked. The token proves "this phone passed verification" without that.
2. **`submit` carries `answers` for a named `questionSet`** instead of a fixed `linkedin` field, so the information
   requested can vary by form version. The server validates against the same shared definition the page renders.

## Components

| Piece | Interface (`server/types.ts`) | Fake | Real |
| --- | --- | --- | --- |
| SMS verify | `SmsVerifier` | any request "texts" the outbox; code is `123456` | `adapters/twilio.ts` (Verify v2) |
| Lead | `Crm` | records to the outbox | `adapters/pipedrive.ts` (Person + Lead + Note) |
| Team alert | `Notifier` | records to the outbox | `adapters/slack.ts` (incoming webhook) |
| Storage | `Store` | — | `JsonFileStore` locally; swap for D1/Postgres |

Each provider is chosen independently by env (`SMS_PROVIDER`, `CRM_PROVIDER`, `NOTIFY_PROVIDER` = `fake` or the
real name). A real provider with missing credentials is a **startup error**, never a silent fallback to fake.

## Decisions worth knowing

- **Store first, then CRM, then Slack.** A verified request is never lost to a downstream outage. Failures are
  logged and recorded on the request (`errors: ["crm"]`). There is **no retry queue yet**: a failed lead needs a
  manual re-run or a small retry job before launch.
- **Phone is the dedupe key.** Resubmitting updates the same request and the same Pipedrive lead, and posts an
  "updated" Slack message rather than a duplicate "new".
- **One validation, two places.** `shared/forms.ts` guides the visitor and is enforced by the API. Never trust the
  browser: the work-email rule (no Gmail etc.) and option membership are re-checked server-side.
- **Answers go into a Pipedrive Note**, not custom fields, so no Pipedrive setup is needed first. Mapping to custom
  fields is a go-live decision.
- **Slack webhooks can't thread or edit**, so an update (name/email arriving later via `extra`) is a second message.
  A bot token with `chat.postMessage` would allow threading.
- **Abuse limits:** per-phone send limit (5/h), per-phone verify attempts (10/h), per-IP limits, CORS locked to
  `ALLOWED_ORIGINS`. The limiter is in-memory, so it is per process; use KV/Redis if the API runs on more than one.
- **Portable runtime.** Hono + Web Crypto (no Node-only crypto) so the same app can run on Node, Cloudflare
  Workers or similar. Only `JsonFileStore` and `server/index.ts` are Node-specific.
- **Dev routes** (`/api/dev/*`, the outbox behind the dev console) exist only when `ENABLE_DEV_ROUTES` is on, which
  defaults to off in production.

## Not built (on purpose)

- The post-submit "impact-question" follow-up text (out of scope for this prototype).
- A retry queue, an admin view, analytics, and bot protection beyond rate limits (e.g. Turnstile).
- Hosting config. The page is a static build and the API is a plain Hono app; choosing the deploy target
  is a go-live step (see GO-LIVE.md).
