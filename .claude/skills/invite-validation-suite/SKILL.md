---
name: invite-validation-suite
description: The control tower's validation testing suite - offline (fakes) and live (credentials) tiers, check catalog and stages, call recorder, safety gates, exports, assumptions ledger, sweeper. Use when adding a check, debugging an integration failure, or running the first live validation.
---

# Validation testing suite

Open **Control tower → "Validation testing suite"** (headline toggle, or `/?view=tower&mode=validation`). Code: `server/validation/`, UI `src/tower/Validation.tsx`, routes `/api/tower/validation/*`.

## Pieces
- `recorder.ts`: wraps the `fetch` given to every Pipedrive/Slack client. Records method, templated path, query, redacted bodies, status, ms, token cost, rate-limit headers, error class (auth/permission/validation/not-found/rate-limit/server/network) and a docs verdict. Tokens are always redacted at capture; emails/phones are masked on export.
- `docs.ts`: verdicts against `docs/pipedrive/index/endpoints.json` and `docs/slack/index/methods.json` (endpoint exists, required fields, undocumented query/body keys; 40-hex custom-field keys allowed).
- `suite.ts`: the check catalog (`CHECKS`) and `executeRun`. Stages 0 preflight, 1 read-only, 2 setup, 3 write chain, 4 Slack, 5 Socket Mode, 6 end to end, 7 webhooks, 8 strict fakes (offline only).
- `service.ts`: tiers, safety gates, run history (`.data/validation-runs.json`, last 20), assumptions ledger (`ASSUMPTIONS`), capabilities, fake-vs-live compare, fixture promotion, orphan sweeper.
- `report.ts`: Markdown / JSON / cURL exports.

## Golden examples (stage 9, offline)
`golden.ts` replays the JSON examples printed in the crawled docs against our code, reading `docs/*/_sources` at run time (a docs refresh changes the expectations). `lenientJson` tolerates placeholders (`<x>`, `( the object data )`), elisions, `//` comments and the docs' own typos. Groups: Slack response shapes vs the fake, every documented Slack error as `SlackError` + classified, the `block_actions` payload driving a real Claim, Socket Mode hello/disconnect/envelope/ack, Block Kit keys we emit vs keys the docs show, Pipedrive webhook v2 payload through `server/tower/webhook.ts`, schema-completeness of the Pipedrive fake (`responseData` property lists), and sent request values vs documented enums/required fields. They prove structure, not live behavior. The Pipedrive fake fills every documented response property (null when it has no value) so code is never tested against thinner responses than the real API sends.

## Tiers
- **Offline & demo**: fresh in-memory fakes per run, no credentials. Same check bodies as live, plus strict mode (read-only token, 429, 5xx, network loss, missing scope, not_in_channel).
- **Live**: locked until real Pipedrive credentials are connected (demo data does not count). Gates: typed company domain, second confirmation when tagged production, budget guard (estimated tokens must be under 10% of `x-daily-requests-left`), 120 ms call spacing. Writes only touch `[VT <runId>]` marker records, deleted in a `finally` (`pdCleanup`); anything left is listed as an orphan and removable with the sweeper (`[VT ` prefix).
- Manual steps (Socket Mode button click, webhook receiver) report `manual`, never a false pass.

## Adding a check
Add an entry to `CHECKS` with `stage`, `needs`, `write`, `tokens` (cost from the docs index), and `run(env, step)`. Use `step(id, title, fn)`: throw to fail, `warn(msg)` / `skip(msg)` for soft outcomes. Register cleanup refs in `env.cleanup` for anything created. Offline must stay green: `test/validation.test.ts` fails on any fail/warn and on any docs mismatch (except the deliberate strict-mode probe). Add an `ASSUMPTIONS` entry if the check proves a new assumption.

## First live run
Use a sandbox account. Run stages 0 and 1 first (no writes), then 2-3, then 4/6 with a test channel, then 5 with a click. Copy the failures as Markdown, correct the fakes where "Fake vs live" shows field differences, and promote real responses to `test/fixtures/live/`. See `invite-activation` for cutover.
