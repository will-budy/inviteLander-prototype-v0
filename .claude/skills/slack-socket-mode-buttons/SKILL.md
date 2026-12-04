---
name: slack-socket-mode-buttons
description: Making Slack buttons work on a local machine with Socket Mode (no public URL) - app-level token, apps.connections.open, WebSocket handshake, envelope acknowledgement, block_actions payload, reconnects, and the Claim/Archive handlers. Use when touching server/tower/socket.ts or interactive behaviour.
---
# Socket Mode + interactive buttons

Code: `server/tower/socket.ts` (`SocketRunner`), handler `Tower.interactive` in `server/tower/service.ts`. Tested with a fake WebSocket in `test/tower.test.ts`.

## Protocol (docs: apis/events-api/using-socket-mode)
1. `POST apps.connections.open` with the **app-level token** (`xapp-…`, scope `connections:write`) in the `Authorization` header (not a param) => `{ ok, url: "wss://…" }`.
2. Open a WebSocket to `url`. Slack sends `{"type":"hello"}`.
3. Every inbound envelope has `envelope_id`, `type`, `payload`. **Acknowledge each one** by sending `{"envelope_id": "<id>"}` over the socket (no signature check needed: the socket is pre-authenticated). Interactive payloads must be acknowledged/handled within **3 seconds**; do real work after acking.
4. `{"type":"disconnect","reason": "warning" | "refresh_requested" | "link_disabled"}`: expect these regularly (connections refresh); reconnect quickly. Up to 10 concurrent connections are allowed.
5. Buttons arrive as `type: "interactive"` with a `block_actions` payload: `user.id`, `channel.id`, `message.ts`, `actions[0].action_id`, `actions[0].value`, `response_url`, `trigger_id`.
- Node 22+ has a global `WebSocket`; `SocketRunner` accepts an injected implementation for tests.
- Turning Socket Mode on removes the need for (and the option to set) a public Request URL.

## Our handlers
- `tower_claim`: `users.info` => email (needs `users:read` + `users:read.email`) => the active Pipedrive user with that email => `PATCH /api/v1/leads/{id} {owner_id}` => `chat.update` the message to "Claimed by …". No matching email => ephemeral reply, nothing changes.
- `tower_archive`: `PATCH /api/v1/leads/{id} {is_archived:true, archive_reason}` => message updated. The button has a `confirm` dialog.
- Every action is written to the delivery log (kind `action`) with success/failure.

## Production note
For a hosted deployment, switch to the HTTP Request URL model (verify Slack's signing secret on each request). Socket Mode is intended for local/dev; the handler `Tower.interactive(payload)` is transport-independent, so only the receiver changes.
