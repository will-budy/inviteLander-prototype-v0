# Launch and test, step by step

For humans and agents. Do the steps in order and stop at the first failure. Everything through step 6 needs **no credentials**.

> **Agents:** run each command yourself, read the real output, and report results as pass/fail with evidence. Never paste, echo, log or commit a token. Never run the Live tier, a sweep, or anything that writes to a real account without the user's explicit yes in chat, and never type credentials on the user's behalf.

## 1. Prerequisites
- Node 22+ (`node -v`). Ports 5273 (page) and 8873 (API) free.
- No `.env` needed. With none, every provider is a fake.

## 2. Install and verify the code
```bash
npm install
npm run typecheck
npm test
```
Expected: typecheck silent; tests `fail 0` (about 65). If a test fails, stop and read it before launching.

## 3. Launch
```bash
npm run dev
```
Open **http://localhost:5273**. In fake SMS mode the verification code is always `123456`. Check `http://localhost:8873/api/tower/validation/state` returns JSON (agents: `curl -s` it).

## 4. Test the lander (human, 2 minutes)
1. Use the floating **Form versions** panel: switch Questions asked, Layout, Choice style, Verify order. Submit a form.
2. Toggle **Budy for Senior Living** and try presets A–E.
3. Open the dev console under the panel: you should see the fake SMS, Pipedrive lead and Slack message with the form's key fields.

## 5. Test the control tower with demo data
1. Click **Control tower** (top right). It opens without credentials (empty tables). Click **Use demo data** (or **Connect Pipedrive** → modal → **Use demo data instead**).
2. **Requests**: rows appear; open one, run an action (assign, note). Token cost is shown first.
3. **Slack alerts** → connect demo → send a test post; simulate a **Claim** click and watch the owner and message update.

## 6. Run the validation suite (offline)
Click **Validation testing suite** in the headline toggle (`/?view=tower&mode=validation`) → **Offline & demo** → **Run all checks**.
Expected: all pass (stages 0–10, including the **Automation** stage and **Golden examples**, the docs' own payloads replayed against our code), 1 `manual` (webhook receiver; Socket click is skipped offline). Any fail or warn is a bug in this repo: copy the Markdown export (failures only) and fix before continuing.

Agents can run the same thing headless:
```bash
curl -s -X POST localhost:8873/api/tower/validation/run -H 'content-type: application/json' -d '{"tier":"offline"}'
```
Then complete [AUDIT-CHECKLIST.md](AUDIT-CHECKLIST.md), sections A and B.

Stage 12 (Platform) also runs offline: durable state across restart, outbox crash recovery, leader lease, redaction, signed state and Slack signatures.

## 7. Live tier (only with real credentials, after approval)
1. Use a **sandbox** Pipedrive account and a **test** Slack workspace/channel. Prepare tokens per [GO-LIVE.md](GO-LIVE.md) (Slack bot `xoxb-…`, optional app-level `xapp-…` with `connections:write`).
2. Control tower → **Connect Pipedrive** (modal): real domain and token, account type **sandbox**; then connect Slack.
3. Validation suite → **Live (with credentials)**. Enter the test channel, type the company domain, then run stages **in order**, stopping at the first failure:
   - 0 Preflight, 1 Read-only (no writes)
   - 2 Setup (creates labels + custom fields), 3 Write chain (marker records `[VT <run>]`, cleaned up)
   - 4 Slack, 6 End to end
   - 5 Socket Mode: click Claim/Archive on a test message within 60 s
4. Copy failures (Markdown, masked), fix the code or the fakes ("Fake vs live" tab shows field differences), promote real responses to fixtures, re-run offline.
5. If anything shows "leftover records", run **Tools → Sweeper** (dry run first).
6. Complete [AUDIT-CHECKLIST.md](AUDIT-CHECKLIST.md) section C, then follow the `invite-activation` skill for production cutover.

## Troubleshooting
| Symptom | Likely cause |
| --- | --- |
| Tower says "not available" | Not localhost, `TOWER=off`, or production build |
| Live tab locked 🔒 | Connected with demo data, or not connected |
| Stage 1 `403` on permissionSets | Token not admin; expected warn |
| Claim says no email | Slack app lacks `users:read.email` |
| Lead create does not echo custom fields | Assumption A6 failed; answers fall back to the local store/Note |
| Port in use | Stop the other `npm run dev` |
