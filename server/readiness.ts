/* Credentials readiness: what is configured, what is missing, and what it blocks. Built from env NAMES and live connection
   state only; it never returns or logs a value. Shown at startup, in the Access tab, and at GET /api/tower/readiness. */
import type { Tower } from "./tower/service.ts"

export type ReadyItem = { id: string; group: "core" | "sign-in" | "slack" | "pipedrive" | "texts" | "abuse" | "ops"; label: string; status: "ok" | "missing" | "warn" | "off"; detail: string; needs?: string[] }
type Env = Record<string, string | undefined>

export function readiness(env: Env, tower?: Tower): { items: ReadyItem[]; summary: { ok: number; missing: number; warn: number; off: number }; ready: boolean } {
    const prod = env.NODE_ENV === "production", has = (...k: string[]) => k.every((x) => !!env[x]), items: ReadyItem[] = []
    const add = (id: string, group: ReadyItem["group"], label: string, status: ReadyItem["status"], detail: string, needs?: string[]) => items.push({ id, group, label, status, detail, needs })
    const req = (ok: boolean) => (ok ? "ok" : prod ? "missing" : "warn") as ReadyItem["status"]
    const https = (u?: string) => !!u && /^https:\/\//.test(u)

    add("env.production", "core", "Production mode", prod ? "ok" : "warn", prod ? "NODE_ENV=production" : "Running in development mode: fakes and loopback-only tower are in effect", ["NODE_ENV"])
    add("env.session", "core", "Session secret", req(has("SESSION_SECRET")), has("SESSION_SECRET") ? "Set" : "Signs sessions and OAuth state", ["SESSION_SECRET"])
    add("env.secretsKey", "core", "Secrets key (encrypts stored tokens)", req(has("SECRETS_KEY")), has("SECRETS_KEY") ? "Set" : "openssl rand -base64 32; keep it stable", ["SECRETS_KEY"])
    add("env.tower", "core", "Control tower enabled", env.TOWER ? (env.TOWER === "on" ? "ok" : "missing") : prod ? "missing" : "ok", env.TOWER === "on" || (!prod && env.TOWER !== "off") ? "On" : "Off: the tower is disabled in production unless TOWER=on", ["TOWER"])
    add("env.publicUrl", "core", "Public HTTPS URL", has("PUBLIC_URL") ? (https(env.PUBLIC_URL) ? "ok" : "warn") : prod ? "missing" : "off", has("PUBLIC_URL") ? (https(env.PUBLIC_URL) ? "Set" : "PUBLIC_URL should be https:// (secure cookies, Slack and Twilio callbacks)") : "OAuth redirects, status links and Twilio signature checks need it", ["PUBLIC_URL"])
    add("env.db", "core", "Persistent database path", has("DB_FILE") ? "ok" : prod ? "warn" : "off", has("DB_FILE") ? "Set: make sure it is on a persistent volume" : "Defaulting to .data/app.db: mount a volume there or state is lost on redeploy", ["DB_FILE"])
    add("env.origins", "core", "Allowed origins", has("ALLOWED_ORIGINS") ? "ok" : prod ? "warn" : "off", has("ALLOWED_ORIGINS") ? "Set" : "Defaults to http://localhost:5273", ["ALLOWED_ORIGINS"])

    const login = has("SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET", "SLACK_REDIRECT_URI")
    add("login.slack", "sign-in", "Sign in with Slack", env.AUTH === "off" && !prod ? "off" : req(login), login ? "Configured" : "Needed so people can sign in to the tower", ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET", "SLACK_REDIRECT_URI"])
    add("login.team", "sign-in", "Workspace pinned", has("SLACK_TEAM_ID") ? "ok" : prod ? "warn" : "off", has("SLACK_TEAM_ID") ? "Only your workspace can sign in" : "Without it, anyone with a Slack account can attempt sign-in and no first admin is created", ["SLACK_TEAM_ID"])
    add("login.admins", "sign-in", "Bootstrap admins", has("ADMIN_EMAILS") ? "ok" : prod ? "warn" : "off", has("ADMIN_EMAILS") ? "Set" : "Nobody can be promoted to admin on first sign-in", ["ADMIN_EMAILS"])

    const slackApp = has("SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET", "SLACK_INSTALL_REDIRECT_URI"), s = tower?.s.slack
    add("slack.install", "slack", "Slack one-click install", slackApp ? "ok" : "off", slackApp ? "Configured" : "Optional: otherwise paste a bot token in the Slack tab", ["SLACK_INSTALL_REDIRECT_URI"])
    add("slack.connected", "slack", "Slack workspace connected", s && !s.demo ? "ok" : s?.demo ? "warn" : prod ? "missing" : "off", s && !s.demo ? `Connected${tower?.slackInfo ? ` to ${tower.slackInfo.team}` : ""}` : s?.demo ? "Demo workspace only" : "Not connected")
    const sig = !!(tower?.slackSigningSecret() || env.SLACK_SIGNING_SECRET), sock = !!s?.appToken
    add("slack.buttons", "slack", "Claim / Archive buttons", sock || sig ? "ok" : s && !s.demo ? (prod ? "missing" : "warn") : "off", sock ? `Socket Mode (${tower?.socketStatus ?? "unknown"})` : sig ? "HTTP interactivity: set the Request URL to {PUBLIC_URL}/api/slack/interactivity" : "Needs an app-level token (Socket Mode) or a signing secret (HTTP)", ["SLACK_SIGNING_SECRET"])

    const pdApp = has("PIPEDRIVE_CLIENT_ID", "PIPEDRIVE_CLIENT_SECRET", "PIPEDRIVE_REDIRECT_URI"), pd = tower?.s.pd
    add("pd.install", "pipedrive", "Pipedrive OAuth app", pdApp ? "ok" : "off", pdApp ? "Configured" : "Optional: otherwise paste an API token in Setup", ["PIPEDRIVE_CLIENT_ID", "PIPEDRIVE_CLIENT_SECRET", "PIPEDRIVE_REDIRECT_URI"])
    add("pd.connected", "pipedrive", "Pipedrive account connected", pd && !pd.demo ? "ok" : pd?.demo ? "warn" : prod ? "missing" : "off", pd && !pd.demo ? `Connected to ${pd.companyDomain}${pd.oauth ? " (OAuth)" : " (API token)"}` : pd?.demo ? "Demo data only" : "Not connected")

    add("sms.verify", "texts", "Phone verification (Twilio Verify)", env.SMS_PROVIDER === "twilio" ? (has("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID") ? "ok" : "missing") : prod ? "warn" : "off", env.SMS_PROVIDER === "twilio" ? "Real codes" : "Fake codes (123456): requesters are not really verified", ["SMS_PROVIDER", "TWILIO_VERIFY_SERVICE_SID"])
    const mp = env.MESSENGER ?? (prod ? "off" : "fake")
    add("sms.messenger", "texts", "Texts to requesters", mp === "twilio" ? (has("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "PUBLIC_URL") && has("TWILIO_FROM") || has("TWILIO_MESSAGING_SERVICE_SID") ? "ok" : "missing") : mp === "fake" ? "warn" : "off", mp === "twilio" ? "Status callback: {PUBLIC_URL}/api/messaging/twilio/status" : mp === "fake" ? "Fake: nothing is actually sent" : "Off", ["MESSENGER", "TWILIO_FROM"])

    add("abuse.captcha", "abuse", "Captcha", (env.CAPTCHA_PROVIDER ?? "off") === "turnstile" ? (has("TURNSTILE_SECRET", "TURNSTILE_SITE_KEY") ? "ok" : "missing") : prod ? "warn" : "off", (env.CAPTCHA_PROVIDER ?? "off") === "turnstile" ? "Turnstile" : "Off: the honeypot and rate limits are the only abuse protection", ["CAPTCHA_PROVIDER", "TURNSTILE_SECRET", "TURNSTILE_SITE_KEY"])
    add("ops.proxy", "ops", "Trusted proxy hops", has("TRUST_PROXY") ? "ok" : prod ? "warn" : "off", has("TRUST_PROXY") ? `TRUST_PROXY=${env.TRUST_PROXY}` : "Unset: client IP is the socket address. Behind a load balancer set TRUST_PROXY=1 or every visitor shares one rate limit", ["TRUST_PROXY"])
    add("ops.metrics", "ops", "Metrics scrape token", has("METRICS_TOKEN") ? "ok" : "off", has("METRICS_TOKEN") ? "Set" : "Metrics are reachable from loopback only", ["METRICS_TOKEN"])

    const summary = { ok: 0, missing: 0, warn: 0, off: 0 }; for (const i of items) summary[i.status]++
    return { items, summary, ready: summary.missing === 0 }
}
