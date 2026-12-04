# Pipedrive knowledge base

Research -> crawl -> document, for building and maintaining the CRM stack behind the invite lander.

| Layer | Where | What |
| --- | --- | --- |
| Raw corpus | `_sources/entities/*.json`, `_sources/pages/*.md`, `_sources/guides/*.md`, `_sources/manifest.json` | 44 API reference entities (embedded OpenAPI-derived data + rendered markdown) and 13 guides, each stamped with URL and retrieval time |
| Index | `index/endpoints.json` | 346 endpoint versions: method, path, version, scopes, token cost, params, body schema, response fields |
| Cross-check | `index/crosscheck.md` | Index vs rendered page (cost, required fields) |
| Skills | `../../.claude/skills/*` | 7 general Pipedrive skills + 4 invite-specific skills |
| Tests | `test/pipedrive-contract.test.ts`, `test/pipedrive-skills.test.ts` | Adapter vs documented API; skill claims vs corpus |

Refresh: `npm run pipedrive:refresh`, then review `git diff docs/pipedrive/index` and run `npm test`.
Guides are fetched by hand: `curl -H "Accept: text/markdown" https://pipedrive.readme.io/docs/<slug>`.

## Verification status
- **Verified offline (against Pipedrive's published docs):** every endpoint, version, field name/type, required field, scope and token cost the adapter and skills use; guide facts quoted in skills.
- **Found by this process:** the adapter used v1 `POST /persons` + `PUT /persons/{id}` with `phone`/`email`; the current reference lists only v2 (`POST`/`PATCH /api/v2/persons`, `phones`/`emails`). Fixed. Webhook `name` is required per the reference but absent from the v2 guide's table.
- **Control tower**: `server/tower/pipedrive.ts` requests are checked against this index by `test/tower.test.ts` (query params, bodies, required fields, token costs).
- **Not verifiable without an account (see the `invite-activation` skill):** whether a live account accepts our calls, the `/leads/inbox/{id}` URL, whether webhook retries reuse `meta.id`, real response shapes, custom-field keys, rate-limit headers.
- Cross-check limits: 96 of 346 index records are not matched by the markdown parser (page-format variants, mostly endpoints we do not use); none is an endpoint the adapter calls.
