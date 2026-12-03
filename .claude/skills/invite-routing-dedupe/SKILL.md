---
name: invite-routing-dedupe
description: Routing and de-duplication design for invite requests in Pipedrive - owner assignment by track, labels, store-level dedupe vs Pipedrive person search, handling repeat submissions and orphan persons. Use when adding assignment rules or fixing duplicate contacts.
---
# Routing and dedupe

## Dedupe layers (outermost first)
1. **Our Store key** (`server/adapters/store.ts`): invite = verified E.164 phone, senior = `email:<lowercased>`. A repeat submission updates the same `InviteRequest` and the same Pipedrive lead (`crm.ref`). This already prevents duplicates for our own repeats.
2. **Pipedrive person lookup** (needed when a person exists from other sources): `GET /api/v2/persons/search?term=<email>&fields=email&exact_match=true` (20 tokens, scope `contacts:read|full|search:read`, burst limit 10 per 2 s). If found, reuse the id instead of creating. Check `GET /api/v1/userSettings` -> `person_duplicate_condition` to know Pipedrive's own rule. Confirm the exact param names in `endpoints.json` (`searchPersons`) before coding.
3. **Idempotency on retry**: persist `crm.personId` right after the person call so a retry resumes at the lead step.

## Routing rules (application side)
```
track = questionSet.track          // "invite" | "senior-living"
owner = ROUTES[track] ?? DEFAULT_OWNER   // integer Pipedrive user ids from env
labels = [LABEL[track], verified ? null : LABEL.unverified]
```
- Pass `owner_id` and `label_ids` on `POST /api/v1/leads`; person gets the same `owner_id`.
- Round robin / capacity: keep a rotating index in the Store; refresh the active-user list (`GET /api/v1/users`) daily.
- Spam/risk: unverified senior leads should be labelled and may be held for review rather than assigned.
- Slack notification should name the owner so the right person acts (see `invite-webhooks-to-slack`).

## Tests to add when implementing
Offline with the recording fetch + endpoints index: search-then-reuse path creates no person; owner/label ids are sent as integer/uuid arrays; a lead create failure after person success keeps `personId`.
