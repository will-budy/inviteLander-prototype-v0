---
name: invite-activation
description: Final-stage runbook for turning the Pipedrive integration on with a real account - sandbox first, smoke tests that prove each documented assumption, production cutover, rollback. Use only when credentials are available.
---
# Activation (do this last)

Everything before this is verified against the published reference only. This stage verifies the **assumptions the docs cannot prove**. Order matters; stop at the first failure.

## 0. Prerequisites
Pipedrive Developer Sandbox account (guide `developer-sandbox-account`; free, separate from production) or a trial. A dedicated integration user. API token (Settings > Personal preferences > API). Never commit it.

## 1. Sandbox smoke test (`CRM_PROVIDER=real`, sandbox domain, Slack/Twilio still fake)
| Check | Pass when | Unverified assumption it proves |
| --- | --- | --- |
| `GET /api/v1/users/me` | 200, id returned | token + domain correct |
| `POST /api/v2/persons` with emails+phones | 200, `data.id` integer | v2 body shape |
| `POST /api/v1/leads` with `person_id` | 201, `data.id` UUID | v1 lead create still live |
| `POST /api/v1/notes` with `lead_id` | 200 | note-on-lead |
| `PATCH /api/v2/persons/{id}` | 200 | update path |
| Open lead URL from `CrmRef.url` | lead opens | `/leads/inbox/{id}` pattern |
| Submit same email twice | one person/lead | dedupe in `invite-routing-dedupe` |
| Response headers | `x-ratelimit-*`, `x-daily-requests-left` present | rate-limit docs |
Capture each response (redact), save under `docs/pipedrive/fixtures/` and update `endpoints.json` response expectations; add tests that replay them.

## 2. Config discovery
`GET /api/v1/leadFields`, `/leadLabels`, `/users` -> record label ids, field keys, owner ids in the environment config (never hard-code).

## 3. Webhook (optional)
Create the webhook to a staging receiver; trigger a lead change; verify payload shape matches `pipedrive-webhooks`; confirm retries stop on 200.

## 4. Production cutover
Production token + domain in the host's secret store; `CRM_PROVIDER=real`; deploy; submit one real test lead, confirm in Pipedrive and Slack; monitor `errors` in the Store and the daily token budget for 24h.

## 5. Rollback
Set `CRM_PROVIDER=fake`; submissions keep being stored and notified (Slack says "Pipedrive: not linked"); re-run failed ones from the Store (`errors` contains `crm`) once fixed.

Sequence with the other providers: see `docs/GO-LIVE.md` (Slack, then Pipedrive, then Twilio).
