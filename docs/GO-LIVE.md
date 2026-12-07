# Go-live checklist

Nothing here has been run against live services. Do these in order, one provider at a time. Providers are
independent, so you can go live with Slack first while SMS and Pipedrive stay fake.

Credentials go in `.env` (git-ignored) or the host's secret store. Never in the repo, never in the page.

## 1. Slack (lowest risk, do first)

1. Create an incoming webhook for the channel that should receive invite requests.
2. `.env`: `NOTIFY_PROVIDER=slack`, `SLACK_WEBHOOK_URL=...`
3. `npm run dev`, submit the form. Check the message in Slack: phone, LinkedIn link, the answers with readable
   labels, and the form version. Adjust `formatSlackMessage` in `server/adapters/slack.ts` if the layout is off.

## 2. Pipedrive

1. Create an API token and note the company subdomain (`acme` in `acme.pipedrive.com`).
2. `.env`: `CRM_PROVIDER=pipedrive`, `PIPEDRIVE_API_TOKEN=...`, `PIPEDRIVE_COMPANY_DOMAIN=...`
3. Submit once. Confirm a **Person** (phone, name falls back to the LinkedIn handle), a **Lead** titled
   "Invite request · …", and a **Note** with the answers. Confirm the lead link in the Slack message opens it.
4. Decide: keep answers in the Note, or add Pipedrive custom fields and map them in `adapters/pipedrive.ts`.
5. If you want Deals instead of Leads, change `createLead` (default chosen was Lead).

## 3. Twilio Verify

1. Create a Verify Service (SID starts `VA`). Use the Account SID and Auth Token (or an API key you adapt to).
2. `.env`: `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`.
3. Test with your own number first. Check: code arrives, wrong code rejected, resend works, expired code rejected.
4. Confirm country coverage. The page only offers seven countries (`shared/phone.ts`); Twilio geo-permissions must
   allow each.
5. Make sure the consent line next to the phone field (`src/content.ts`) is what legal wants before real traffic.

## 4. Before real traffic

- [ ] `NODE_ENV=production`, a long random `SESSION_SECRET` and a separate `SECRETS_KEY`, `TOWER=on`, `PUBLIC_URL` (see [DEPLOY.md](DEPLOY.md)), `ALLOWED_ORIGINS` set to the real page origin.
- [ ] `ENABLE_DEV_ROUTES` off (the default in production). Confirm `/api/dev/outbox` returns 404.
- [ ] Replace `JsonFileStore` with durable storage (D1/Postgres) behind the `Store` interface.
- [ ] Add a retry for requests whose `errors` list is non-empty (CRM/Slack failed after the request was stored).
- [ ] Put the in-memory rate limiter on shared storage if more than one API instance runs.
- [ ] Consider bot protection (e.g. Turnstile) on `send-code`; SMS pumping is the main abuse risk.
- [ ] Decide hosting. Page: any static host. API: Node, or a Workers-style runtime (the app avoids Node-only APIs
      except the store and `server/index.ts`). Set `VITE_API_BASE` if the API is on another origin, and make sure
      CORS allows it.
- [ ] Fold the two contract changes (token, `answers`) back into the homepage's invite form; see ARCHITECTURE.md.
- [ ] Pick the winning form version and delete the others (or keep the switcher for ongoing tests).

## What to verify yourself

Real SMS delivery and rate behavior, Pipedrive field/pipeline mapping in your account, Slack layout in your
workspace, and CORS/deploy behavior on the real host. The unit tests only prove our requests match the providers'
documented shapes.

## Pipedrive: documentation and skills

The Pipedrive adapter is checked against the published API reference (see [docs/pipedrive/README.md](pipedrive/README.md)). Do the live-account steps in the `invite-activation` skill (`.claude/skills/invite-activation/SKILL.md`) last: sandbox smoke test, config discovery, optional webhook, production cutover, rollback.

## Control tower: live testing (do last)

Everything below is verified offline against docs and fakes only; these steps prove it on real accounts. Use a Pipedrive sandbox/trial and a private test Slack channel first.

1. `npm run dev`, open the Control tower, **Connect Pipedrive** with the sandbox token (leave "send local form submissions" off). Expect: user and company shown, `x-daily-requests-left` populated.
2. **Run setup**. Check in Pipedrive: three `Budy ·` lead labels exist; Settings > Data fields > Deal shows the `Budy ·` custom fields. Confirm re-running creates nothing.
3. Create a test lead by hand in Pipedrive with a `Budy · Invite` label; confirm it appears in Requests with the right person and owner.
4. Reconnect with "send local form submissions" ticked; submit the form. Confirm the lead has label, owner and answers in its custom fields, the Note, and a row in the table with answers from Pipedrive.
5. Run each action on a throwaway lead (assign, labels, note, archive, unarchive, convert, delete) and confirm the result in Pipedrive.
6. **Connect Slack** (bot token), choose a private test channel (invite the bot), **Send test**, then **Turn on** auto-post and submit the form: one message, correct fields, permalink in the delivery log.
7. Add the app-level token, reconnect, click **Claim** and **Archive** in Slack: owner changes (requires the clicker's Slack email to match a Pipedrive user), message updates, delivery log records the action.
8. Unverified assumptions to record the outcome of: lead inbox URL pattern, custom-field keys on `POST /api/v1/leads`, response shapes, header values, Slack `users:read.email` availability.
