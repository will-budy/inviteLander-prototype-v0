---
name: pipedrive-webhooks
description: Pipedrive webhooks v2 - creating subscriptions via API, event_action/event_object, payload meta/data/previous, delivery attempts, retries, auth, limits. Use when wiring Pipedrive events to Slack or any HTTP endpoint.
---
# Webhooks (v2)

From `Webhooks` reference (3 endpoints) + guide `guide-for-webhooks-v2`.

- Endpoints (v1 paths, 'v2' is a payload version): `GET /api/v1/webhooks` (list), `POST /api/v1/webhooks` (create, 201), `DELETE /api/v1/webhooks/{id}`. There is **no update**: delete + recreate.
- Create body: `subscription_url` (required), `event_action` (`create|change|delete|*`) required, `event_object` required (activity, board, deal, deal_installment, deal_product, **lead**, note, organization, person, phase, pipeline, product, project, stage, task, user, `*`), optional `version` (`1.0`|`2.0`, default 2.0), `user_id`, `http_auth_user`, `http_auth_password`, `name`.
  - **Doc conflict**: the reference marks **`name` required**; the v2 guide table does not. Send `name` always.
- `subscription_url` must be public, cannot be a Pipedrive API URL, and **must not redirect**.
- Events are checked against the permissions of `user_id` (default: creator). To get all events, use a top-level admin user id.
- Payload: `{ meta: { action, entity, entity_id, company_id, id, correlation_id, timestamp, attempt, webhook_id, user_id, permitted_user_ids, change_source, is_bulk_edit, host }, data: <object now>, previous: <changed fields before> }`.
- **Delivery**: any 2xx = success. Non-2xx or >10 s timeout => retries after 3, 30, 150 s (`meta.attempt` 1..4). Three consecutive days of failures => Pipedrive **deletes the webhook**. Outgoing webhooks don't count against the API rate limit. Max 40 webhooks per user.
- **Idempotency**: the docs say `meta.id` is the "ID of the event triggering the webhook". Dedupe on it, but whether a retry reuses the same `meta.id` is **not documented** - confirm during activation (fallback: dedupe on `meta.entity_id` + `meta.timestamp`/`correlation_id`).
- Auth: Pipedrive offers HTTP basic auth on your endpoint (`http_auth_user/password`) - there is **no documented signature header**; protect the receiver with basic auth + an unguessable path, and verify by re-fetching the object (`GET` by `meta.entity_id`) before trusting sensitive fields.

## Receiver checklist
1. Verify basic auth, return 200 fast (<10 s); do work async.
2. Dedupe on `meta.id` (see Idempotency caveat); ignore duplicates already processed.
3. Filter `meta.entity == "lead"`; map from `data`.
4. Health: weekly `GET /api/v1/webhooks` and alert if our webhook is missing/inactive (3 failing days deletes it silently).
