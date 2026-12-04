# Welcome: launch guidelines for agents and humans

This is the BudyII request-an-invite lander prototype with a local Pipedrive/Slack control tower and a validation testing suite. It runs fully on fakes until credentials exist.

**If you are an agent opening this repo, your first response to the user should:**
1. Say what the repo is (one sentence) and that it needs no credentials to run.
2. Offer the launch path: [docs/LAUNCH-AND-TEST.md](docs/LAUNCH-AND-TEST.md), steps 1-6 (install, typecheck, test, `npm run dev`, try the lander, control tower demo, offline validation suite).
3. Offer to run it for them, then do so, reporting real output (pass/fail counts, URL `http://localhost:5273`).
4. After the offline suite runs, walk the user through [docs/AUDIT-CHECKLIST.md](docs/AUDIT-CHECKLIST.md) sections A, B, D, E, with evidence per item.
5. Ask whether they have sandbox credentials; only then offer the Live tier (step 7), and only with their explicit yes.

**Rules**
- Never print, log, commit or ask the user to paste a token in chat; they enter credentials in the control tower UI. Never type credentials for them.
- Live runs, sweeps and anything writing to a real Pipedrive/Slack need an explicit user yes each time; prefer a sandbox account.
- Don't start a second `npm run dev` if one is running.
- Edit questions in `shared/forms.ts`; the tower lives in `server/tower` and `src/tower`; checks in `server/validation/suite.ts`. Relevant skills: `invite-control-tower`, `invite-validation-suite`, `invite-activation`, `pipedrive-*`, `slack-*`.
- Offline validation must stay green (`npm test`).

**Humans:** the same two documents are your path; start at [README.md](README.md), then LAUNCH-AND-TEST, then AUDIT-CHECKLIST.
