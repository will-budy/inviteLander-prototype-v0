/* OAuth install flows and Slack request signing. All network access goes through an injected fetch, so the flows are
   tested offline against fakes; they have NOT been run against live Slack/Pipedrive (see docs/ASSUMPTIONS in the validation ledger).
   - Slack install: oauth/v2/authorize -> oauth.v2.access (bot token)             docs: authentication/installing-with-oauth
   - Pipedrive:    oauth.pipedrive.com/oauth/authorize -> /oauth/token (+refresh) docs: pipedrive-oauth skill
   - Slack HTTP interactivity: X-Slack-Signature = v0=HMAC_SHA256(secret, "v0:" + ts + ":" + rawBody), 5-minute replay window. */
import { createHmac, timingSafeEqual } from "node:crypto"

export type PdOAuth = { accessToken: string; refreshToken: string; expiresAt: number; apiDomain: string }
export type AppCreds = { clientId: string; clientSecret: string; redirectUri: string }

export const SLACK_BOT_SCOPES = ["chat:write", "channels:read", "groups:read", "channels:join", "users:read", "users:read.email", "im:write"]

/* ---------- signed, expiring, user-bound `state` (blocks login CSRF on the install callbacks) ---------- */
export function signState(secret: string, kind: string, userId: number, now = Date.now(), ttlMs = 10 * 60_000): string {
    const body = Buffer.from(JSON.stringify({ k: kind, u: userId, e: now + ttlMs, n: Math.random().toString(36).slice(2) })).toString("base64url")
    return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`
}
export function verifyState(secret: string, state: string | undefined, kind: string, userId: number, now = Date.now()): boolean {
    const [body, sig] = (state ?? "").split("."); if (!body || !sig) return false
    const want = createHmac("sha256", secret).update(body).digest("base64url"); if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return false
    try { const p = JSON.parse(Buffer.from(body, "base64url").toString()) as { k: string; u: number; e: number }; return p.k === kind && p.u === userId && p.e > now } catch { return false }
}

/* ---------- Slack install ---------- */
export const slackInstallUrl = (a: AppCreds, state: string, scopes = SLACK_BOT_SCOPES) => "https://slack.com/oauth/v2/authorize?" + new URLSearchParams({ client_id: a.clientId, scope: scopes.join(","), redirect_uri: a.redirectUri, state })
export async function slackExchange(a: AppCreds, code: string, f: typeof fetch = fetch): Promise<{ botToken: string; teamId: string; teamName: string; scope: string }> {
    const j = (await (await f("https://slack.com/api/oauth.v2.access", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: a.clientId, client_secret: a.clientSecret, code, redirect_uri: a.redirectUri }) })).json().catch(() => ({}))) as { ok?: boolean; access_token?: string; error?: string; team?: { id: string; name: string }; scope?: string }
    if (!j.ok || !j.access_token) throw new Error(`Slack install failed: ${j.error ?? "no token returned"}`)
    return { botToken: j.access_token, teamId: j.team?.id ?? "", teamName: j.team?.name ?? "", scope: j.scope ?? "" }
}

/* ---------- Pipedrive OAuth ---------- */
export const pipedriveAuthUrl = (a: AppCreds, state: string) => "https://oauth.pipedrive.com/oauth/authorize?" + new URLSearchParams({ client_id: a.clientId, redirect_uri: a.redirectUri, state })
async function pdToken(a: AppCreds, form: Record<string, string>, f: typeof fetch, now: number): Promise<PdOAuth> {
    const res = await f("https://oauth.pipedrive.com/oauth/token", { method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${a.clientId}:${a.clientSecret}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) })
    const j = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; api_domain?: string; error?: string; message?: string }
    if (!res.ok || !j.access_token || !j.refresh_token || !j.api_domain) throw new Error(`Pipedrive OAuth failed (${res.status}): ${j.error ?? j.message ?? "incomplete token response"}`)
    return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: now + (j.expires_in ?? 3600) * 1000, apiDomain: j.api_domain }
}
export const pipedriveExchange = (a: AppCreds, code: string, f: typeof fetch = fetch, now = Date.now()) => pdToken(a, { grant_type: "authorization_code", code, redirect_uri: a.redirectUri }, f, now)
export const pipedriveRefresh = (a: AppCreds, refreshToken: string, f: typeof fetch = fetch, now = Date.now()) => pdToken(a, { grant_type: "refresh_token", refresh_token: refreshToken }, f, now)
/** "https://acme.pipedrive.com" -> "acme" (the client builds URLs from the company domain). */
export const domainOf = (apiDomain: string) => apiDomain.replace(/^https?:\/\//, "").replace(/\.pipedrive\.com.*$/, "")

/* ---------- Slack request signatures ---------- */
export function slackSignature(secret: string, ts: string | number, rawBody: string) { return "v0=" + createHmac("sha256", secret).update(`v0:${ts}:${rawBody}`).digest("hex") }
export function verifySlackSignature(secret: string | undefined, ts: string | undefined, sig: string | undefined, rawBody: string, nowMs = Date.now(), windowSec = 300): { ok: true } | { ok: false; reason: string } {
    if (!secret) return { ok: false, reason: "signing secret not configured" }
    const t = Number(ts); if (!ts || !Number.isFinite(t)) return { ok: false, reason: "missing timestamp" }
    if (Math.abs(nowMs / 1000 - t) > windowSec) return { ok: false, reason: "stale timestamp" }
    const want = slackSignature(secret, ts, rawBody); if (!sig || sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return { ok: false, reason: "bad signature" }
    return { ok: true }
}
