---
name: pipedrive-maintenance
description: Keeping a Pipedrive integration healthy and the Pipedrive doc corpus current - refresh crawl, contract tests, token budget monitoring, webhook health, custom-field drift, token rotation. Use for recurring audits and when Pipedrive announces changes.
---
# Maintenance

## Keep the skills current
1. `node scripts/pipedrive/crawl.mjs` (re-crawls 44 reference pages; guides are saved by hand in `_sources/guides/` - re-fetch with `Accept: text/markdown` from `https://pipedrive.readme.io/docs/<slug>`).
2. `node scripts/pipedrive/build-index.mjs && node scripts/pipedrive/crosscheck.mjs`.
3. `git diff docs/pipedrive/index/endpoints.json` - any changed path/version/scope/body/cost is a skill/adapter review item. Then `npm test` (contract tests fail on drift that affects us).
Cadence: before each release and monthly; docs were last crawled per `_sources/manifest.json`.

## Operational checks (need a live account; see `invite-activation`)
- Daily-budget: `x-daily-requests-left`; 75%/100% emails go to admins; invite flow costs ~10+5+10 tokens per request.
- Webhook health weekly (`GET /api/v1/webhooks`); recreate if gone.
- Custom-field drift: compare `GET /api/v1/leadFields` against config keys; alert on missing keys.
- Labels: ensure configured label ids still exist.
- Token rotation: regenerating the API token breaks everything; rotate with env update + restart in one change, and watch `GET /api/v1/users/me`.
- Failed-sync backlog: requests with `errors: ["crm"]` in the Store need a retry job (not built yet).
