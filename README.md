# inviteLander-prototype-v0

Prototype of the BudyII **request-an-invite** lander and the backend that would support live submissions:
phone verification → structured lead → Pipedrive → Slack alert to the Budy team.

It runs **entirely on fake providers** until credentials exist, so you can launch it, click through every form
version, and see exactly what Twilio, Pipedrive and Slack *would* receive.

> Status: prototype. The real Twilio / Pipedrive / Slack adapters are written to those services' documented
> APIs and unit-tested against a recording `fetch`, but have **never run against a live account**.
> See [docs/GO-LIVE.md](docs/GO-LIVE.md).

> **New here?** Step-by-step launch and test: [docs/LAUNCH-AND-TEST.md](docs/LAUNCH-AND-TEST.md). After running the validation suite, complete [docs/AUDIT-CHECKLIST.md](docs/AUDIT-CHECKLIST.md). Agents: see [AGENTS.md](AGENTS.md).

## Run it locally

Needs Node 22+.

```bash
npm install
npm run dev
```

Open **http://localhost:5273**. That starts the page (Vite, 5273) and the API (Hono, 8873); no `.env` needed.
In fake SMS mode the verification code is always **123456**.

| Command | What it does |
| --- | --- |
| `npm run dev` | Page + API with reload |
| `npm test` | Validation, API lifecycle, adapter-contract tests |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Typecheck + production build of the page |
| `npm start` | API only (set `PORT`, `ALLOWED_ORIGINS`, `SESSION_SECRET` for anything beyond local) |

## Try the form versions

The floating **Form versions** panel (right side) switches the form live. Every choice is mirrored into the URL,
so a combination is a shareable link, e.g. `/?set=deep&layout=single&style=dropdown&verify=last`.
Add `&panel=0` to hide the prototype panels and see the page as a visitor would.

| Axis | URL param | Options |
| --- | --- | --- |
| **Questions asked** (information requested) | `set` | `minimal` (LinkedIn only) · `qualifier` (role, team size, goals, LinkedIn) · `deep` (name, work email, company, role, stage, goals, free text, LinkedIn) |
| **Layout** (how it's asked) | `layout` | `stepped` one question per screen · `single` everything on one page |
| **Choice questions** | `style` | `dropdown` (select / checklist menu) · `cards` · `chips` · `list` (plain radios/checkboxes). Applies to both *select one* and *select all that apply* questions |
| **Phone verification** | `verify` | `first` verify, then questions · `last` questions, then verify |

### Budy for Senior Living

The **Budy for Senior Living** switch at the top of the panel turns on a second form: the discovery-call intake
(name, email, optional phone, organization, then "have we met before?" and "which best describes your
organization?"). While it is on, the four invite-form rows below it are greyed out and locked, and the **A–D** buttons
pick the experience (A–E):

| | Layout | Choice controls |
| --- | --- | --- |
| **A** | One question at a time | Dropdown |
| **B** | One question at a time | Cards |
| **C** | One question at a time | Chips |
| **D** | Two pages with Back/Next: "A little about you", then the questions. Closest to the original form | Classic radios and checkboxes |
| **E** | D's two pages plus a third optional page, "Last questions!": what they'd hand a BudyII teammate (select all, two-column grid), team size and AI teammates (numbers), and what inspired them (free text) | Classic radios and checkboxes |

URL: `/?senior=1&v=D` (or `v=E`). E's third page is written for BudyII (what to hand an AI teammate, team size) rather than carrying over a community-operator questionnaire. This form does not verify a phone number (phone is optional), so it posts to `/api/lead`
keyed by email, with a honeypot and a tighter per-IP limit. Slack and Pipedrive label these as
"Senior Living inquiry".

The **dev console** (below the panel) shows what the fake providers "sent": the verification text, the Pipedrive
lead, and the Slack message, with the key fields from the form.

## Control tower (Pipedrive table + Slack alerts)

The **Control tower** button next to "Prototype v0" (or `/?view=tower`) opens a local console:

1. **Connect Pipedrive** (optional to look around): the tower opens without credentials, with empty tables. The **Connect Pipedrive** button opens a modal for the company domain + API token (tested with `GET /api/v1/users/me`, tagged sandbox or production), or **Use demo data** (nothing leaves your machine).
2. **Requests**: a table of invite and Senior Living requests read from Pipedrive: contact, owner, labels, and every form answer as a column. Click a row for details, then run documented API actions (reassign, labels, note, archive, convert to deal, delete), singly or in bulk, with the token cost shown first.
3. **Pipedrive setup**: one click creates the lead labels and one custom field per form question, so answers are queryable in Pipedrive.
4. **Slack alerts**: connect a bot token, pick the leads channel, and every new request posts there with a structured message (templates, rules per track/verification/channel, delivery log with retry). Claim and Archive buttons work locally through Socket Mode when an app-level token is added.

Credentials stay on the server (optionally remembered in the git-ignored `.data/tower.json`). The tower is localhost-only; set `TOWER=off` to disable it. Details: [.claude/skills/invite-control-tower](.claude/skills/invite-control-tower/SKILL.md), docs in [docs/pipedrive](docs/pipedrive/README.md) and [docs/slack](docs/slack/README.md).

### Validation testing suite

The headline toggle **Invite requests · control tower | Validation testing suite** (or `/?view=tower&mode=validation`) opens a test console:

- **Offline & demo** runs every check against the in-memory Pipedrive and Slack fakes with no credentials: reads, setup, a full lead lifecycle on marker records, Slack post/update/delete, Socket Mode envelopes, and strict mode (restricted scopes, 429, 5xx, network loss). Every call is verified against the crawled docs.
- **Live (with credentials)** is locked until a real Pipedrive account is connected, then runs the same checks against it in stages, behind a typed-domain confirmation, a production second confirmation and a token-budget guard. Writes only touch `[VT <run>]` marker records and are cleaned up.
- **Golden examples** (offline stage 9) replay the JSON examples printed in the Pipedrive/Slack docs against our handlers, parsers and fakes.
- Results group by stage, integration or feature, expand/collapse per check and step, and copy as Markdown, JSON or cURL (tokens always redacted, emails/phones masked by default). Also: call log, assumptions ledger, capabilities matrix, fake-vs-live comparison, fixture promotion and an orphan sweeper.

Details: [.claude/skills/invite-validation-suite](.claude/skills/invite-validation-suite/SKILL.md).

## Platform (P1-P8)

Durable SQLite state, outbox worker with leader lease, health/alerts/metrics, Slack sign-in with roles and audit, ownership rules, request lifecycle with status page and optional texts, privacy erase/retention, work queue with lead timeline, config presets with preview/publish/undo, outcomes dashboard. Deploy notes and env vars: [docs/DEPLOY.md](docs/DEPLOY.md).

## Add or change a question

Questions are data in [`shared/forms.ts`](shared/forms.ts). The page renders from it and the API validates against
it, so one edit changes both. Add a field (`text`, `email`, `phone`, `number`, `longtext`, `linkedin`, or `choice` with `multiple`
true/false) to a question set, or add a whole new set. Lander copy is in [`src/content.ts`](src/content.ts).

## How it fits together

```
Browser (Vite + React)  ──/api──▶  Hono API  ──▶  SmsVerifier  (fake | Twilio Verify)
  shared/forms.ts  ◀── same validation ──▶        Store        (JSON file | swap for D1/Postgres)
                                                  Crm          (fake | Pipedrive Lead)
                                                  Notifier     (fake | Slack webhook)
```

Details, the API contract, and design decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
Turning on real services: [docs/GO-LIVE.md](docs/GO-LIVE.md).

## Layout

```
shared/    form schema + validation + phone rules (used by page AND API)
src/       the lander page, form versions switcher, dev console
server/    Hono API, config, adapters (fake/ twilio/ pipedrive/ slack/ store)
test/      node:test suites
docs/      architecture and go-live checklist
```

Provenance: the form flow and copy follow the homepage in `jae-budy/budy-ii-web` (invite section, copy per its
PR 21). This repo is standalone; it does not use that repo's Framer pipeline.
