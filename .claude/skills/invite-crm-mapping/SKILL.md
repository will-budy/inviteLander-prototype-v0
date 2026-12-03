---
name: invite-crm-mapping
description: How this repo's request-an-invite and Senior Living submissions map onto Pipedrive (Person + Lead + Note), including the Crm adapter contract, field-by-field mapping, v1/v2 choices, and how to add custom fields or labels. Use when changing server/adapters/pipedrive.ts, forms, or the CRM data model.
---
# Invite -> Pipedrive mapping

Code: `server/adapters/pipedrive.ts` (`pipedriveCrm`), contract in `server/types.ts` (`Crm.createLead/updateLead`, returns `CrmRef {id, url, personId}`), data in `shared/forms.ts`. Verified offline by `test/pipedrive-contract.test.ts` against `docs/pipedrive/index/endpoints.json`.

## Sequence on create (3 calls, ~20 tokens)
1. `POST /api/v2/persons` `{ name, emails:[{value,primary,label:"work"}]?, phones:[{value,primary,label:"mobile"}]? }` -> `data.id` (integer). Only `name` is meaningful; omit `emails`/`phones` when absent (never send empty values).
2. `POST /api/v1/leads` `{ title, person_id }` -> `data.id` (**UUID**). Title: `Invite request · <name>` or `Senior Living inquiry · <name>`.
3. `POST /api/v1/notes` `{ content, lead_id }` - the human-readable answers (label: value per field of the question set). Notes avoid needing custom fields; they are not queryable/filterable.
Update (same person re-submits): `PATCH /api/v2/persons/{personId}` + a new Note on the lead.

## Field mapping
| Source | Pipedrive |
| --- | --- |
| name / first+last / linkedin handle fallback | Person `name` |
| verified phone (invite) / optional phone (senior) | Person `phones[0]` |
| work email (`/extra`) / email (senior) | Person `emails[0]` |
| every question-set answer | Note `content` |
| track | Lead title prefix (and, at activation, a Label) |
| `verified` flag, source meta | Note text today; custom field later |

## Extending (do these in order)
- **Labels**: create once with `POST /api/v1/leadLabels {name,color}`; store ids in env/config (`label_ids` takes UUIDs). Candidate labels: `Invite`, `Senior Living`, `Unverified`.
- **Custom fields** (queryable answers): create on **Deal** fields (Leads inherit them), read the generated 40-char key with `GET /api/v1/leadFields`, store key per environment, send as extra top-level keys on `POST /api/v1/leads`. Add an explicit allowlist exemption in the contract test; update this skill.
- **Org linking**: if `organization` is collected, `POST /api/v2/organizations` then pass `organization_id` (a lead needs person OR org).
- Keep the adapter dumb: all mapping in small pure functions (`contact`, `note`, `kind`) so tests cover them.

## Known gaps (do not claim otherwise)
- Never run live. Lead inbox URL (`/leads/inbox/{id}`) is undocumented; confirm in activation.
- If `POST persons` succeeds and `POST leads` fails, an orphan Person remains and a retry creates another. Mitigation to build: look up by email first (see `invite-routing-dedupe`) and persist `personId` before the lead call.
- No retry queue: failures are recorded in `request.errors` only.
