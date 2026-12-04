# Automation rollout: sandbox first, then production

For humans and agents. Everything here that writes to a real Pipedrive or Slack needs an explicit yes from the account owner each time. Prefer a sandbox Pipedrive account and a throwaway Slack channel. Never paste tokens into chat; enter them in the control tower UI.

## 0. Offline (no credentials)
`npm test` and the validation suite (offline) must be green, including stage 10 (Automation). Open the **Automation** tab with demo data: Readiness, Explain / dry run, routing, reminders, digest, events.

## 1. Slack readiness (live, read-only)
1. Slack app scopes: `chat:write`, `channels:read`, `groups:read`, `channels:join`, `users:read`, `users:read.email` (plus `connections:write` app token for buttons). DMs need no extra scope: `chat.postMessage` to a user id opens the bot DM.
2. Automation tab → **Readiness** must show no `fail`. `warn` rows are acceptable only with a written reason (unmatched person, placeholder escalation target).
3. People: every active Pipedrive owner matched, or overridden.
4. Set the escalation target to a real person (name, email or Slack ID). Until then `el-jefe` is shown as placeholder text.

## 2. Live checks, stage 11 (writes marker messages, deleted afterwards)
Validation → Live → stage **11 Automation (live)**, in a test channel:
- `auto.live.dm`: a marker DM to you (the Slack user matching your Pipedrive email). Proves the user-id DM path and the `D…` channel.
- `auto.live.mention`: `<@you>` in the test channel. The tests never use `@here`/`@channel`.
- `auto.live.thread`: a reply with `thread_ts`.
- `auto.live.webhook`: manual (step 4).
Record outcomes in the assumptions ledger (`confirmed live` or `contradicted live`).

## 3. Polling (no public URL)
Automation → Pipedrive events → enable polling, **Poll now** once (captures the baseline; nothing is announced). Change a lead's owner in Pipedrive; the next poll announces it, and changes made from the tower itself are not echoed. Token cost per poll is shown; `GET /leads/archived` is read in full every poll (it has no `updated_since`).

## 4. Webhook receiver (optional transport)
Pipedrive can only call a public https URL.
1. Start a tunnel to the API port, e.g. `cloudflared tunnel --url http://localhost:8873` or `ngrok http 8873`.
2. Enter `https://<tunnel-host>/api/webhooks/pipedrive`, click **Test URL** (expects the receiver's own 401 for a probe), then **Register** (creates lead, deal and note subscriptions with basic auth; all-or-nothing).
3. Change a lead in Pipedrive: one post, no duplicate if polling also sees it (event ids are de-duplicated).
4. **Remove** unregisters the subscriptions. The basic-auth password is only kept on disk when "remember" is on; otherwise re-register after a restart. Pipedrive deletes a webhook after three days of failures.

## 5. Production cutover and rollback
1. Follow `invite-activation` for Pipedrive; keep rules pointed at a test channel first.
2. Turn on, in this order: routing (default), repeat threads, digest, reminders (business hours), events. One at a time, watching the delivery log and the **Explain** view.
3. Rollback: disable the rule or the feature toggle (instant); Remove webhooks; the lander keeps working because Slack failures never block a submission.

## Known unverified until run live
DM permission behaviour in your workspace, mention rendering, `users:read.email` matching, webhook v2 delivery for `lead` objects (verify the subscription is accepted), and Slack rate limits under bursts.
