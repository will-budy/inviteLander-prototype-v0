---
name: pipedrive-leads
description: Pipedrive Leads, lead labels, lead sources and lead fields - what a Lead is, required links, create/update/archive/convert, custom fields (inherited from Deals), label and source behaviour. Use when creating, routing or reporting on leads.
---
# Leads, LeadLabels, LeadSources, LeadFields

All facts from `docs/pipedrive/index/endpoints.json` + guides `adding-a-lead`, `core-api-concepts-custom-fields`.

## Leads (v1 CRUD; convert is v2; search exists in v1 and v2, prefer v2: 20 vs 40 tokens)
- `POST /api/v1/leads` (201, 10 tokens, scope `leads:full`). Body: **`title` required**; must also link **`person_id` or `organization_id`** (guide: create the Person first). Optional: `owner_id` (defaults to the API user), `label_ids` (uuid array), `value {amount,currency}` (both required if present), `expected_close_date`, `visible_to`, `was_seen`, `origin_id`, `channel`, `channel_id`.
- Lead `id` is a **UUID string**, not an integer. Person/org ids are integers.
- API-created leads get source/origin `API` automatically. **Lead sources are read-only** (`GET /api/v1/leadSources` returns names only) - you cannot set a custom source via the API; use a **label** or custom field to tag the form/track instead.
- `PATCH /api/v1/leads/{id}` (note PATCH, not PUT) updates; `is_archived` + `archive_reason` archive. `DELETE` 6 tokens. `GET /api/v1/leads/{id}` 2 tokens; `GET /api/v1/leads` 20 tokens (filters: owner_id, person_id, organization_id, filter_id, updated_since). Search `GET /api/v2/leads/search` 20 tokens.
- Convert: `POST /api/v2/leads/{id}/convert/deal` (40 tokens, async: poll `GET /api/v2/leads/{id}/convert/status/{conversion_id}`).

## Labels
- `GET/POST /api/v1/leadLabels`, `PATCH/DELETE /api/v1/leadLabels/{id}`. Create body: `name`, `color` (enum: blue, brown, dark-gray, gray, green, orange, pink, purple, red, yellow). Leads reference labels by **id** in `label_ids`, so look up/create labels once and cache ids (do not send names).

## Fields / custom fields
- **Leads have no custom-field set of their own: they inherit Deal custom fields.** Discover keys with `GET /api/v1/leadFields` (and DealFields). Keys are 40-char hashes that **differ per account**, so never hard-code them: read from config/env per environment. Multi-option fields use `set`; single option `enum`; monetary fields expose a `<key>_currency` sub-key.
- The reference body schema for create does not list custom-field keys; they are accepted as extra top-level properties (guide: updating-custom-field-value). `test/pipedrive-contract.test.ts` flags unknown fields, so add a deliberate exemption when you introduce custom fields.

## Gotchas
- Lead without person/org => 4xx. Create the Person first and pass its integer id.
- A Note attaches with `lead_id` (v1 Notes); notes don't need custom fields, so they are our zero-setup answer store.
- Leads live in the Leads Inbox; URL pattern `https://{domain}.pipedrive.com/leads/inbox/{uuid}` is used by our adapter but is **not documented** - verify at activation.
