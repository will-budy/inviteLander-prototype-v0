---
name: slack-blocks-and-messages
description: Building structured Slack messages with Block Kit - header, section fields, context and actions blocks, button elements, limits, escaping, updating a message after a click. Use when changing server/tower/messages.ts or designing a new notification template.
---
# Block Kit messages

Code: `server/tower/messages.ts` (templates, `buildMessage`, `withOutcome`). Verified by `test/tower.test.ts` ("message templates respect Block Kit limits").

## Limits (from the crawled reference pages)
- Up to **50 blocks per message** (100 in modals/Home).
- `header`: plain_text only, **max 150 chars**.
- `section`: `text` 1-3000 chars; or `fields` (array, **max 10**, each **max 2000** chars). Fields render in two columns.
- `actions`: **max 25 elements**; elements are buttons, selects, overflow menus, date pickers.
- `button`: `text` plain_text (~30 chars before truncation), `action_id`, `value` **max 2000**, `url` max 3000 (a url button still sends an interaction payload), `style` `primary|danger` (use sparingly), optional `confirm` dialog.
- `context`: small grey line of elements (we show track, verified, form id).

## Conventions in this repo
- Always set top-level `text` (plain, no markup) as the notification fallback.
- **Escape user text**: `& < >` => `&amp; &lt; &gt;` before putting it in mrkdwn (Slack's own rule); never put raw answers in `<...>` link syntax.
- Buttons carry `value = {"lead": "<pipedrive lead uuid>"}` only (no PII, well under 2000).
- Sample/test messages carry no live action buttons (they would act on a fake lead).
- After a click, rebuild the message and `chat.update` with the actions block replaced by a context line (`withOutcome`) so it cannot be clicked twice.
- Templates are data (`Template`: header, showContact, showOwner, fieldIds, buttons, footer), edited in the Slack tab with a live preview rendered by the same `buildMessage`.
