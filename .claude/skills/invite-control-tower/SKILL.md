---
name: invite-control-tower
description: The local invite-request control tower - architecture, files, API routes, demo mode, how Pipedrive answers are stored as custom fields with a local-store fallback, Slack rules and delivery log, safety defaults, and how to extend or test it. Use when changing anything under server/tower or src/tower.
---
# Invite control tower

Open with the **Control tower** button next to "Prototype v0" (`/?view=tower`). Runs only on localhost (`/api/tower/*` refuses other Hosts; `TOWER=off` disables; off in production unless `TOWER=on`).

## Map
| Concern | File |
| --- | --- |
| Metered Pipedrive client, setup (labels + custom fields), list/read, actions | `server/tower/pipedrive.ts` |
| In-memory Pipedrive / Slack for demo + tests | `server/tower/fake-pipedrive.ts`, `fake-slack.ts` |
| Slack Web API client, post-with-recovery | `server/tower/slack.ts` |
| Block Kit templates | `server/tower/messages.ts` |
| Socket Mode runner | `server/tower/socket.ts` |
| Orchestration, rules, deliveries, button handler, persistence | `server/tower/service.ts` |
| HTTP routes | `server/tower/routes.ts` |
| UI | `src/tower/{Tower,Requests,Slack,shared}.tsx` |
| Tests (every request checked against both docs indexes) | `test/tower.test.ts` |

## Data model decisions
- **Answers live in Pipedrive (Option A)**: setup creates labels `Budy · Invite / Senior Living / Unverified` and one text custom field per distinct form field (`POST /api/v2/dealFields`, `varchar`/`text`; Leads inherit Deal fields). Keys (40-char hashes) are discovered at setup and stored in the tower file; `leadExtras` adds them (plus `label_ids`, `owner_id`) to `POST /api/v1/leads`.
- **Fallback (Option B)**: leads without those fields (older leads) show answers from our own Store matched by `crm.id`; the drawer says which source was used.
- A lead is "ours" if it has one of our labels **or** the adapter's title prefix.
- Reading = `GET /api/v1/leads` (paged, 100) + batched `GET /api/v2/persons?ids=` (<=100) + `GET /api/v1/users`: ~30 tokens per refresh for a small account. Filtering is client-side (the Leads list has no label filter).

## Safety defaults
- Credentials: server memory; "remember" writes `.data/tower.json` (mode 0600, git-ignored). Views never include secrets.
- Local form submissions are **not** forwarded to a real Pipedrive unless the box is ticked at connect (demo mode forwards to the fake).
- Slack posts only through explicit rules; the default rule is created by "Turn on" and uses template `auto` (by track).
- Destructive actions (delete) confirm; bulk actions show tokens = per-call cost x leads.

## Demo mode
"Use demo data" / "Use demo workspace" run the real clients against the fakes: setup, 4 seeded requests, claim/archive simulation buttons in the delivery log. Nothing leaves the machine.

## Extending
New action: add to `ACTIONS` + `runAction` (its method/path must exist in `endpoints.json`; the catalog shows cost/scopes automatically), then a test. New template field: it is just a form field id. New rule condition: `Rule` type + `onRequest` + Slack tab row.
