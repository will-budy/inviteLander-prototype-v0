/* One recorder for every Pipedrive and Slack call: timing, templated path, redacted request/response, token cost,
   rate-limit headers, a docs verdict and an error class. Wraps a fetch implementation, so the clients are unchanged. */
import { verdictPipedrive, verdictSlack, pdNorm, pdEndpoint, type Verdict } from "./docs.ts"

export type Integration = "pipedrive" | "slack" | "socket" | "app"
export type ErrorClass = "auth" | "permission" | "validation" | "not-found" | "rate-limit" | "server" | "network" | "unknown"
export type CallRecord = {
    id: string; seq: number; at: string; runId?: string; checkId?: string; stepId?: string; feature: string; integration: Integration
    method: string; path: string; operation?: string; query: Record<string, string>; reqBody?: unknown
    status: number; ms: number; ok: boolean; errorClass?: ErrorClass; error?: string; tokens?: number
    rate: { dailyLeft?: number; limit?: number; remaining?: number; retryAfter?: number }; resBody?: unknown; docs: Verdict
}
export type Ctx = { runId?: string; checkId?: string; stepId?: string; feature?: string }

const SECRET_KEY = /token|secret|password|authorization|api_key/i
const SECRET_VALUE = /\b(xox[bpa]-[A-Za-z0-9-]+|xapp-[A-Za-z0-9-]+)\b/g
const MAX = 6000

/** Deep copy with credentials removed. Always applied at capture. */
export function redact(v: unknown, depth = 0): unknown {
    if (typeof v === "string") return v.replace(SECRET_VALUE, "[redacted]").replace(/^[0-9a-f]{40}$/, "[redacted]")
    if (Array.isArray(v)) return v.slice(0, 50).map((x) => redact(x, depth + 1))
    if (v && typeof v === "object" && depth < 8) return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, SECRET_KEY.test(k) ? "[redacted]" : redact(x, depth + 1)]))
    return v
}
/** Emails and phone numbers masked (for exports). Opt-in per export; on by default in the UI. */
export function maskPII(v: unknown): unknown {
    if (typeof v === "string") return v
        .replace(/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, "$1***@$2")
        .replace(/\+?\d[\d\s().-]{8,}\d/g, (m) => "•••" + m.replace(/\D/g, "").slice(-2))
    if (Array.isArray(v)) return v.map(maskPII)
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, maskPII(x)]))
    return v
}
const clip = (v: unknown) => { const s = JSON.stringify(v); return s && s.length > MAX ? s.slice(0, MAX) + `…[truncated ${s.length - MAX} chars]` : v }

export function classify(integration: Integration, status: number, slackError?: string): ErrorClass {
    if (integration === "slack" && slackError) {
        if (/^(invalid_auth|not_authed|token_revoked|token_expired|account_inactive)$/.test(slackError)) return "auth"
        if (/^(missing_scope|not_allowed_token_type|no_permission|restricted_action|access_denied|not_in_channel|is_archived|user_not_in_channel|cant_update_message|cant_delete_message|edit_window_closed|cannot_reply_to_message)$/.test(slackError)) return "permission"
        if (slackError === "ratelimited") return "rate-limit"
        if (/_not_found$|^users_not_found$/.test(slackError)) return "not-found"
        if (/^(invalid_|no_text|msg_too_long|too_many|missing_)/.test(slackError)) return "validation"
        return "unknown"
    }
    if (status === 0) return "network"
    if (status === 401) return "auth"
    if (status === 403) return "permission"
    if (status === 404) return "not-found"
    if (status === 429) return "rate-limit"
    if (status >= 500) return "server"
    if (status >= 400) return "validation"
    return "unknown"
}

export const featureOf = (integration: Integration, path: string): string => {
    if (integration === "slack") return /^chat\./.test(path) ? "Messaging" : /^conversations\./.test(path) ? "Channels" : /^users\./.test(path) ? "Users" : path === "auth.test" ? "Auth" : /^apps\./.test(path) ? "Socket Mode" : "Slack"
    if (/\/leadLabels/.test(path)) return "Labels"
    if (/\/dealFields|\/leadFields/.test(path)) return "Custom fields"
    if (/\/leads\/\{id\}\/convert|\/convert/.test(path)) return "Convert"
    if (/\/leads/.test(path)) return "Leads"
    if (/\/persons/.test(path)) return "Persons"
    if (/\/notes/.test(path)) return "Notes"
    if (/\/users/.test(path)) return "Users"
    if (/\/deals/.test(path)) return "Deals"
    if (/permissionSets/.test(path)) return "Permissions"
    return "Pipedrive"
}

export class CallRecorder {
    records: CallRecord[] = []
    ctx: Ctx = {}
    allowExtraKeys = new Set<string>()
    private seq = 0
    private listeners = new Set<(r: CallRecord) => void>()
    constructor(private cap = 3000) {}
    on(fn: (r: CallRecord) => void) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
    since(seq: number) { return this.records.filter((r) => r.seq > seq) }
    get lastSeq() { return this.seq }

    wrap(inner: typeof fetch, integration: Integration): typeof fetch {
        return (async (url: string, init: RequestInit = {}) => {
            const u = new URL(String(url)), method = String(init.method ?? "GET"), t0 = performance.now()
            let status = 0, text = "", headers: Headers | undefined, netErr = ""
            try { const res = await inner(url, init); status = res.status; headers = res.headers; text = await res.clone().text(); this.add(integration, u, method, init, status, text, headers, t0, ""); return res }
            catch (e) { netErr = e instanceof Error ? e.message : String(e); this.add(integration, u, method, init, 0, "", undefined, t0, netErr); throw e }
        }) as typeof fetch
    }

    private add(integration: Integration, u: URL, method: string, init: RequestInit, status: number, text: string, headers: Headers | undefined, t0: number, netErr: string) {
        let json: any; try { json = text ? JSON.parse(text) : undefined } catch { /* not JSON */ }
        const reqBodyRaw = init.body ? (() => { try { return JSON.parse(String(init.body)) } catch { return String(init.body) } })() : undefined
        const query = Object.fromEntries([...u.searchParams].map(([k, v]) => [k, /token/i.test(k) ? "[redacted]" : v]))
        const slackName = integration === "slack" ? u.pathname.replace("/api/", "") : ""
        const path = integration === "slack" ? slackName : pdNorm(u.pathname)
        const slackErr: string | undefined = integration === "slack" && json && json.ok === false ? String(json.error) : undefined
        const ok = !netErr && (integration === "slack" ? status < 400 && json?.ok === true : status < 400 && json?.success !== false)
        const n = (h: string) => { const v = headers?.get(h); return v == null || v === "" ? undefined : Number(v) }
        const docs: Verdict = integration === "slack"
            ? verdictSlack(slackName, method, method === "GET" ? Object.fromEntries(u.searchParams) : (reqBodyRaw as Record<string, unknown>) ?? {}, method !== "GET" && !!init.body)
            : verdictPipedrive(method, u.pathname, [...u.searchParams.keys()], reqBodyRaw as Record<string, unknown> | undefined, this.allowExtraKeys)
        const rec: CallRecord = {
            id: `c${String(++this.seq).padStart(5, "0")}`, seq: this.seq, at: new Date().toISOString(), ...this.ctx, integration,
            feature: this.ctx.feature ?? featureOf(integration, path), method, path, operation: docs.operation, query,
            reqBody: reqBodyRaw === undefined ? undefined : clip(redact(reqBodyRaw)), status, ms: Math.round(performance.now() - t0), ok,
            ...(ok ? {} : { errorClass: classify(integration, status, slackErr), error: netErr || slackErr || String(json?.error ?? json?.message ?? `HTTP ${status}`).slice(0, 200) }),
            tokens: integration === "pipedrive" ? pdEndpoint(method, u.pathname)?.tokenCost ?? undefined : undefined,
            rate: { dailyLeft: n("x-daily-requests-left"), limit: n("x-ratelimit-limit"), remaining: n("x-ratelimit-remaining"), retryAfter: n("retry-after") },
            resBody: json === undefined ? (text ? clip(text.slice(0, 500)) : undefined) : clip(redact(json)), docs,
        }
        this.records.push(rec); if (this.records.length > this.cap) this.records.splice(0, this.records.length - this.cap)
        for (const fn of this.listeners) fn(rec)
    }
}
