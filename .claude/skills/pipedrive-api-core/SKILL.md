---
name: pipedrive-api-core
description: Pipedrive REST API fundamentals - base URLs, API token vs OAuth auth, v1 vs v2, scopes, token-cost rate limits, burst limits, pagination, errors. Use before writing or reviewing any Pipedrive call.
---
# Pipedrive API core

Source of truth: `docs/pipedrive/index/endpoints.json` (346 endpoint versions, each with method, path, scopes, token cost, params, body schema) built from the crawled reference in `docs/pipedrive/_sources/`. Look an endpoint up there before using it: `node -e` / jq on `endpoints.json`, or read `_sources/pages/<Entity>.md`. Refresh with `node scripts/pipedrive/crawl.mjs && node scripts/pipedrive/build-index.mjs`.

## Facts (reference + guides)
- Base: `https://{companydomain}.pipedrive.com/api/v1|v2/...`. Content-Type `application/json` on POST/PATCH/PUT.
- **API token auth**: header `x-api-token: <token>` (guide: core-api-concepts-authentication). The token is tied to one user + company, one active token per user; regenerating it breaks every integration using it. Query-string `?api_token=` exists in old tutorials; prefer the header (keeps tokens out of logs/URLs).
- **OAuth**: for Marketplace apps; see `pipedrive-oauth`.
- **v1 vs v2**: the API is mid-migration. Many v1 endpoints are replaced by v2 (Persons, Deals, Orgs, Activities, Pipelines, Stages, Projects use v2 for create/update). **Leads create/update/delete/get and Notes remain v1**; Leads convert-to-deal is v2 and Leads search exists in both (v2 is cheaper). Never assume: look up the `version` in `endpoints.json`. Migration guide: `_sources/guides/pipedrive-api-v2-migration-guide.md`.
- v2 changes that bite: `PUT` became `PATCH`; person `phone`/`email` became `phones`/`emails`; `*_name`/`*_hidden` denormalised fields removed; custom fields moved under `custom_fields`; list endpoints are cursor-paginated.
- **Scopes** per endpoint are in the index (`scopes`). Our invite flow needs only `contacts:full`, `leads:full`, `deals:full` (Notes require `deals:full` or `contacts:full`).
- **Rate limits** (guide: core-api-concepts-rate-limiting): daily token budget = 30,000 x plan multiplier (Lite 1, Growth 2, Premium 5, Ultimate 7) x seats, shared by the whole company; exhausted => `429` until midnight (server timezone). Costs: single get 2, list 20, update 10, delete 6, search 40 (v2 cheaper; each endpoint's `tokenCost` is in the index). Burst limit per token over a rolling 2 s: API token 20/40/100/120 (Lite..Ultimate), OAuth apps 4x that; Search API 10 per 2 s. Headers: `x-ratelimit-limit|remaining|reset`, `x-daily-requests-left` (api_token only).
- **Pagination**: v2 and some v1 "collection" endpoints use `cursor` + `limit` (max 500, default 100); read `additional_data.next_cursor` (null = end). Other v1 lists use `start` + `limit`.
- Success envelope: `{ "success": true, "data": ..., "additional_data": ... }`. Create returns 200 or 201 depending on the endpoint (Leads create = 201; check `success` in the index).

## Rules for our code
1. On 429: back off and retry with jitter; never hammer. Treat 5xx as retryable, 4xx (except 429) as permanent and record it.
2. Log method, path, status and `x-daily-requests-left`; never log the token.
3. Run `npm test` - `test/pipedrive-contract.test.ts` fails if the adapter calls an undocumented/deprecated endpoint or sends a field the reference doesn't list.
4. Anything that works only "on live" is not verified until `invite-activation` stage passes.
