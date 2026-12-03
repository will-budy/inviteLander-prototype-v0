---
name: invite-webhooks-to-slack
description: Two ways to notify Slack about new invite requests - app-driven (current Notifier) vs Pipedrive-webhook-driven - with the receiver design, payload mapping, dedupe and failure handling. Use when changing notifications or adding a Pipedrive webhook receiver.
---
# Slack notifications

## Today (app-driven, keep as default)
`server/adapters/slack.ts` posts an incoming-webhook message after the Store write and CRM call, so Slack shows even if Pipedrive is down (and says "Pipedrive: not linked"). Includes key fields and an "Open in Pipedrive" link. Failures only set `errors:["notify"]`.

## Pipedrive-driven (add only for changes made in Pipedrive)
Use it for events we don't originate: owner changed, lead archived, converted to deal, manually created leads.
1. Receiver route e.g. `POST /api/pipedrive/webhook/<unguessable>` with HTTP basic auth matching `http_auth_user/password`.
2. Create: `POST /api/v1/webhooks {name, subscription_url, event_action:"change", event_object:"lead", http_auth_user, http_auth_password, version:"2.0"}` (see `pipedrive-webhooks`; `name` required; one webhook per action, or `*`).
3. Handle: respond 200 immediately; dedupe on `meta.id` (retry reuse unverified, see `pipedrive-webhooks`); use `meta.action`, `data`, `previous` (e.g. `previous.owner_id` -> `data.owner_id`); post to Slack via the existing `Notifier`.
4. Receiver must be public HTTPS, no redirects (Pipedrive requirement).
5. Failure policy: non-2xx for 3 consecutive days deletes the webhook - add a health check.

## Avoid
- Double-posting: do not subscribe to `create lead` if our app already notifies; or filter `meta.change_source`/our own lead ids.
- Trusting `data` blindly: no documented signature; re-fetch the lead by `meta.entity_id` for anything acted upon.
