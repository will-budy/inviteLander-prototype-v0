---
name: slack-api-core
description: Slack Web API fundamentals for a bot integration - token types, HTTP verbs and content types per method, ok/error envelope, rate-limit tiers and Retry-After, channel membership, scopes. Use before writing or reviewing any Slack call.
---
# Slack API core

Source of truth: `docs/slack/index/methods.json` (method, HTTP verb, tier, bot scopes, content types, required args) from the crawl in `docs/slack/_sources/` (refresh: `npm run slack:refresh`). Code: `server/tower/slack.ts`.

## Facts (docs.slack.dev)
- Tokens: bot token `xoxb-…` for Web API calls; app-level token `xapp-…` only for Socket Mode (`apps.connections.open`, scope `connections:write`). Send tokens in `Authorization: Bearer`.
- `POST https://slack.com/api/<method>`; write methods we use accept **`application/json`** bodies. **GET methods ignore JSON bodies** - use the query string: `conversations.list`, `conversations.info`, `conversations.members`, `users.info`, `users.lookupByEmail`, `chat.getPermalink`. (`SlackClient` encodes this.)
- Envelope: HTTP 200 with `{ ok: true, ... }` or `{ ok: false, error: "<code>" }` - errors usually arrive with status 200, so always check `ok`.
- Rate limits: tiers t1 ~1/min, t2 20+/min, t3 50+/min, t4 100+/min; `chat.postMessage` is a special tier (about 1 message per second per channel, plus a workspace limit). On HTTP 429 read the `Retry-After` header (seconds) and wait. Our `postWithRecovery` retries twice, capped at 10 s.
- Errors we handle: `not_in_channel` (bot not a member: public channel => `conversations.join`, private => a human must invite the bot), `channel_not_found`, `ratelimited`, `invalid_auth`, `no_text`, `message_not_found` (chat.update), `users_not_found`.
- Scopes by method (from the index): `chat:write` (postMessage, update, postEphemeral, delete); `channels:read` + `groups:read` (conversations.list/info/members for public/private); `channels:join`; `users:read` (users.info); **email requires `users:read.email` too** (apps must request both).
- `conversations.list`: `types=public_channel,private_channel`, `exclude_archived=true`, `limit` up to 200 in practice, paginate with `cursor` / `response_metadata.next_cursor`.
- `chat.postMessage` text: keep under 4,000 chars (hard truncation at 40,000). Always send a `text` fallback alongside `blocks` (notifications and accessibility).

## Rules for our code
1. Never log tokens. Keep them server-side (the control tower never returns them).
2. Treat Slack as best-effort: record failures in the delivery log and offer retry; never lose the request.
3. A new method => add its page to `scripts/slack/crawl.mjs`, rebuild the index, and extend `test/tower.test.ts` checks (verb, content type, required args).
