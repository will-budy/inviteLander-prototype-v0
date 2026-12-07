# Audit checklist (after running the validation suite)

Complete this after every validation run that matters (before sharing, before enabling forwarding, before go-live). Record each item as ✅ / ❌ / n/a with a one-line note or the run id. For agents: attach evidence (command output, run id, export excerpt) to every ✅; an unchecked item is a ❌.

Run id: ________  Tier: offline / live  Account tag: sandbox / production  Date: ________  Reviewer: ________

## A. Suite results (offline)
- [ ] `npm run typecheck`, `npm test`, `npm run build` pass
- [ ] Offline run: 0 fail, 0 warn; only expected `manual`/`skip` steps
- [ ] No "docs: mismatch" calls except the deliberate probe in `strict.pd-faults`
- [ ] "Left over records" is 0
- [ ] Golden examples stage (9) passes: fakes match the docs' responses, errors, `block_actions`, Socket Mode envelopes, Block Kit keys and webhook v2 payload
- [ ] Strict checks pass (read-only token, 429, 5xx, network loss, missing scope, not_in_channel, invalid_auth)
- [ ] Automation stage (10) passes: routing + owner DM, repeat threads, reminders/escalation, digest, Pipedrive events (poll + webhook, echo and retry dedupe)
- [ ] Automation hardening (`auto.hardening`) passes; Readiness panel has no `fail`; Explain shows why a rule would not post
- [ ] Stage 11 live checks (DM, mention, thread) recorded in the ledger; webhook round trip done per `docs/AUTOMATION-ROLLOUT.md` or marked unverified
- [ ] Automation tab: default routing is `@here` + owner mention + owner DM; the escalation target `el-jefe` is a placeholder until a real Slack user/email is set; the live DM/mention/webhook paths are listed as unverified in the ledger until run against a real workspace

## B. Safety and data handling
- [ ] Export contains no tokens (`xoxb-`, `xapp-`, API token, 40-hex keys) - grep the Markdown/JSON
- [ ] Exports shared outside the team were created with "mask emails/phones" on
- [ ] `.env`, `.data/` and fixtures contain no secrets or real PII (`git status`, `git diff --cached`)
- [ ] Control tower is localhost-only (a request with another Host returns 403)
- [ ] "Send local submissions to Pipedrive" is off unless intended

## C. Live tier (skip if no credentials; the ledger must then say "unverified")
- [ ] Account was tagged correctly; production runs had the second confirmation and a stated reason
- [ ] Stages 0-1 passed before any write stage was run
- [ ] Preflight: rate-limit headers present (A2); budget before/after noted
- [ ] Setup idempotent; custom field codes are 40-char keys (A4, A5)
- [ ] Lead create echoes custom fields (A6); round trip and table parse pass
- [ ] Assign, labels, note, archive/unarchive, convert + status poll pass (A7, A8)
- [ ] Cleanup deleted lead, deal, person, Slack message; or sweeper dry run lists nothing (A9)
- [ ] Slack post/update/permalink/delete pass in the test channel (A11); `users:read.email` result recorded (A12)
- [ ] Socket Mode: hello received and a real click was acked and acted on (A13, A14)
- [ ] End-to-end adapter check passed; Slack message shows the form's key fields (A15)

## D. Assumptions ledger
- [ ] Every row is `confirmed live`, `contract checked` (offline only), or has a written reason it is open
- [ ] Any `contradicted live` row has an issue or a fix and a re-run
- [ ] "Fake vs live" shows no unexplained field differences; differences were fixed in the fakes
- [ ] Useful live responses promoted to `test/fixtures/live/` (masked) and `npm test` still passes

## E. Docs and skills
- [ ] Skills under `.claude/skills/` and `docs/` reflect any behavior changed by findings
- [ ] If Pipedrive/Slack docs changed: `npm run pipedrive:refresh` / `npm run slack:refresh` and tests re-run

## F. Sign-off
- [ ] Open items listed with owner and next step: ______
- [ ] Decision: stay offline / continue live testing / ready for activation (`invite-activation` skill)

## F. Platform (P1-P8)

- [ ] `npm test` is green and validation stage 12 passes (durability, outbox, lease, redaction, signatures).
- [ ] Sign-in, roles and audit log behave per `test/auth.test.ts`; live Slack OIDC/install unverified until run with credentials.
- [ ] Queue, lead drawer, Outcomes, Configuration (preset → diff → publish → undo, previews, Send to me) and Health tabs render with demo data.
- [ ] Privacy erase dry run lists Pipedrive, Slack and local copies before anything is deleted.
- [ ] Live-only items marked unverified in docs/DEPLOY.md are accepted or scheduled for sandbox runs.
