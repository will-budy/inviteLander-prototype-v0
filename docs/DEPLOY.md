# Deploying the control tower

Single container, one persistent volume. State is one SQLite file (`DB_FILE`, default `.data/app.db`), so mount a volume at its directory and run **one** instance, or several that share the volume only if you use Slack HTTP interactivity (below); only one holds the scheduler's leader lease at a time.

## Environment

| Variable | Purpose |
|---|---|
| `NODE_ENV=production` | Refuses `AUTH=off`; requires `SESSION_SECRET` and `SECRETS_KEY` |
| `TOWER=on` | **Required in production**: the control tower is off by default there |
| `DB_FILE` | SQLite path on the persistent volume |
| `AUTH` | `on` (default in production) or `off` (dev only: loopback admin `dev@localhost`) |
| `SESSION_SECRET` | Signs sessions and OAuth state. Rotating it logs everyone out but loses nothing |
| `SECRETS_KEY` | Seals stored Slack/Pipedrive tokens (AES-GCM), `openssl rand -base64 32`. Required in production; keep it stable, losing it means reconnecting both |
| `PUBLIC_URL` | Public origin, used for OAuth redirects, status links, Twilio signature checks |
| `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_REDIRECT_URI` | Sign in with Slack (OIDC) |
| `SLACK_INSTALL_REDIRECT_URI` | Slack app install (bot token) callback |
| `SLACK_TEAM_ID` | Pin sign-in to your workspace. First user becomes admin only when pinned |
| `SLACK_SIGNING_SECRET` | Verifies `/api/slack/interactivity` (HTTP buttons, no Socket Mode) |
| `ADMIN_EMAILS`, `DEFAULT_ROLE` | Bootstrap admins; role for others (`viewer` recommended) |
| `PIPEDRIVE_CLIENT_ID`, `PIPEDRIVE_CLIENT_SECRET`, `PIPEDRIVE_REDIRECT_URI` | Pipedrive OAuth install (tokens refresh automatically) |
| `SMS_PROVIDER=twilio` | Phone verification codes via Twilio **Verify** (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`) |
| `MESSENGER` | Texts to requesters, separate from Verify. `off`, `fake`, or `twilio` (+ `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` or `TWILIO_MESSAGING_SERVICE_SID`) |
| `CAPTCHA_PROVIDER` | `off`, `fake`, or `turnstile` (+ `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY`) |
| `METRICS_TOKEN` | Bearer token for `/api/metrics` from non-loopback scrapers |

## Slack app settings

- Redirect URLs: `SLACK_REDIRECT_URI` (`/api/auth/callback`) and `SLACK_INSTALL_REDIRECT_URI` (`/api/slack/oauth/callback`). The manifest in the Slack tab pre-fills both, plus the interactivity URL and the `im:write` scope; its host is whatever origin you copied it from, so copy it from the public URL.
- Pasting tokens instead of OAuth: the Slack tab takes bot token, optional app-level token (Socket Mode) and signing secret. Reinstalling via OAuth keeps the app-level token and signing secret already stored.
- Interactivity request URL: `{PUBLIC_URL}/api/slack/interactivity` (needed for multi-instance or no app-level token; Socket Mode still works for a single local instance).
- Bot scopes: see `SLACK_BOT_SCOPES` in `server/oauth.ts`.
- Twilio status callback: `{PUBLIC_URL}/api/messaging/twilio/status`.

## Probes

`/api/healthz` (liveness), `/api/readyz` (503 if the scheduler stalls), `/api/metrics` (Prometheus text). Alerts raise in the Health tab and DM the admins.

## Verified vs not

Everything above is covered by offline tests against injected fakes (`npm test`, validation stages 0-12). **Not yet run against live services:** Slack OIDC and install, Pipedrive OAuth and refresh, Slack HTTP interactivity delivery, Twilio sends and status callbacks, Turnstile. Run the Live tier of the validation suite in a sandbox first; see [LAUNCH-AND-TEST.md](LAUNCH-AND-TEST.md) step 7.

Known gaps: the production server does not yet serve the built SPA for deep links (`/status/:token`); put a static host or rewrite rule in front, or serve `dist/` with an index fallback.
