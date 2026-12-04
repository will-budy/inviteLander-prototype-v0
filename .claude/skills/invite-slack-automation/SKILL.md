---
name: invite-slack-automation
description: Slack automation in the control tower - per-person routing (@here, owner mention, owner DM), repeat-submission threads, stale-unclaimed-lead reminders with escalation, digest, and Pipedrive events to Slack (polling first, webhook receiver second) with echo suppression. Use when changing server/tower/automation.ts or the Automation tab.
---
# Slack automation (server/tower/automation.ts, src/tower/Automation.tsx)

Defaults (decided with the owner): a new lead posts to the rule's channel with `<!here>` plus `<@owner>` and DMs the owner. "Unclaimed" = still the default owner (`mapping.ownerId`, else the connected Pipedrive user); a Claim click or any other owner means claimed. One team time zone drives business hours. Escalation target is the placeholder `el-jefe` (resolved by name/email/ID via `users.list` / `users.lookupByEmail`; unresolved names show as visible placeholder text).

- **Routing**: `resolveRoute` (pure). Pipedrive user -> Slack user by email (`users.lookupByEmail`, needs `users:read.email`), manual override per person. A DM is `chat.postMessage` with `channel` = Slack user id (documented; no `conversations.open` needed). No match: post to channel anyway, or skip (per rule).
- **Repeats**: a rule with event `updated` applies `repeat`: `thread` (reply under the original post, at most one per lead per 24 h), `message`, or `ignore`.
- **Reminders**: `remindTick` walks channel posts; steps are `{afterMin, action: thread|dm|escalate}` counted in business minutes (`businessMinutes`). Claim, archive, ack, deletion or a changed owner stop a lead; Snooze pauses. Buttons: Claim / Snooze / Acknowledge.
- **Digest**: open + unclaimed counts and oldest unclaimed, once per local day after the chosen hour.
- **Events**: `poll()` diffs `GET /leads` (`updated_since`) plus `/leads/archived` (no `updated_since`: read in full, a mismatch the offline docs check caught) and optionally `GET /api/v2/deals`; first run is a baseline. `receiveWebhook` (route `/api/webhooks/pipedrive`, basic auth, always 2xx once authenticated) feeds the same `onEvent`, which dedupes by event id and drops echoes of the tower's own writes (`noteWrite` by field + value, 5 min).
- **Webhooks need a public https URL**; Pipedrive cannot reach localhost, so tunnel it. Polling needs nothing.
- **Verify**: `npm test` (test/automation.test.ts) and validation stage 10 (`server/validation/automation.ts`). Live behavior (DM permission, mention rendering, webhook delivery) stays unverified until run on a real workspace.
