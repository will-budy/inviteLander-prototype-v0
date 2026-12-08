/* Identity and access: Sign in with Slack (OpenID Connect), server-side sessions, CSRF, roles, route policy, audit log.
   AUTH=on  : every /api/tower/* call needs a session; roles gate what each user can do.
   AUTH=off : development only (refused when NODE_ENV=production); acts as a local admin and the tower stays loopback-only.
   Slack OIDC flow (docs: authentication/sign-in-with-slack): authorize at slack.com/openid/connect/authorize ->
   openid.connect.token (code -> access_token) -> openid.connect.userInfo (email, name, team id). */
import { clientIp, trustProxyFrom } from "./clientip.ts"
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import type { Context, MiddlewareHandler } from "hono"
import { deleteCookie, getCookie, setCookie } from "hono/cookie"
import type { Db } from "./db/db.ts"

export type Role = "viewer" | "agent" | "admin"
export const ROLE_RANK: Record<Role, number> = { viewer: 1, agent: 2, admin: 3 }
export const isRole = (x: unknown): x is Role => x === "viewer" || x === "agent" || x === "admin"
export type Principal = { id: number; email: string; name: string; role: Role; slackId?: string }
export type SlackLogin = { clientId: string; clientSecret: string; redirectUri: string; teamId?: string }
export type AuthOpts = {
    db: Db; mode: "on" | "off"; production?: boolean; slack?: SlackLogin
    /** emails that become admin on first sign-in */ admins?: string[]
    trustProxy?: number; defaultRole?: Role; fetchImpl?: typeof fetch; now?: () => number; ttlMs?: number
    /** returns a JSON-able snapshot of configuration, diffed around each write so the audit log can show before/after */
    snapshot?: () => Record<string, unknown>
}

export const DEV_USER: Principal = { id: 0, email: "dev@localhost", name: "Local dev", role: "admin" }
const sha = (s: string) => createHash("sha256").update(s).digest("hex")
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

/* ---------- route policy: the minimum role for each tower route; anything unlisted needs admin ---------- */
type Rule = [method: "GET" | "POST", path: RegExp, role: Role]
export const POLICY: Rule[] = [
    // reads that need admin: they expose raw call payloads, exports, audit and user lists
    ["GET", /^\/validation\/(calls|export)$/, "admin"], ["GET", /^\/audit$/, "admin"], ["GET", /^\/users$/, "admin"], ["GET", /^\/automation\/webhook$/, "admin"],
    ["GET", /^\/(slack\/channels|pipedrive\/log)$/, "agent"],
    ["GET", /^\/(state|requests|queue|lead\/[^/]+|outcomes|explain|stream|views|config\/(presets|draft|versions)|slack\/config|slack\/deliveries|slack\/demo-feed|automation|automation\/dry-run|automation\/readiness|automation\/people|automation\/digest\/preview|health|validation\/(state|catalog|capabilities|compare|current|runs\/[^/]+))$/, "viewer"],
    // working the queue
    ["POST", /^\/(requests\/action|slack\/resend|slack\/deliveries\/retry|slack\/simulate-click|health\/ack|jobs\/retry|lifecycle\/transition|lifecycle\/send-invite|queue\/bulk|views|views\/delete)$/, "agent"],
]
export function minRole(method: string, path: string): Role {
    const m = method === "HEAD" ? "GET" : method
    for (const [rm, re, role] of POLICY) if (rm === m && re.test(path)) return role
    return "admin"
}
/** Routes that never need a session because they carry their own proof (signature, basic auth, loopback) or are the lander itself. */
export const PUBLIC_ROUTES: [method: string, path: RegExp][] = [
    ["GET", /^\/api\/(health|healthz|readyz|metrics|config)$/], ["POST", /^\/api\/(send-code|verify-code|submit|lead|extra)$/],
    ["GET", /^\/api\/auth\/(login|callback|me)$/], ["POST", /^\/api\/auth\/logout$/],
    ["POST", /^\/api\/webhooks\/pipedrive$/], ["POST", /^\/api\/slack\/interactivity$/], ["POST", /^\/api\/messaging\/twilio\/status$/],
    ["GET", /^\/api\/(slack|pipedrive)\/oauth\/callback$/], ["GET", /^\/api\/status\/[^/]+$/], ["POST", /^\/api\/analytics$/],
]

const PII_KEY = /^(email|phone|workemail|query|q)$/i
const piiTag = (v: string) => "pii:" + createHash("sha256").update(v.trim().toLowerCase()).digest("hex").slice(0, 10)   // lets an admin correlate entries without keeping the address or number
const SECRET_KEY = /(token|secret|password|authorization|cookie|api.?key|signing)/i
const SECRET_VAL = /\b(xox[a-z]-|xapp-)[A-Za-z0-9-]+/g
export const redactDeep = (v: unknown, depth = 0): unknown => {
    if (v == null || depth > 6) return v
    if (typeof v === "string") return v.replace(SECRET_VAL, "[redacted]")
    if (Array.isArray(v)) return v.map((x) => redactDeep(x, depth + 1))
    if (typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, SECRET_KEY.test(k) ? "[redacted]" : PII_KEY.test(k) && typeof x === "string" ? piiTag(x) : redactDeep(x, depth + 1)]))
    return v
}

export class AuthError extends Error { constructor(public status: number, message: string) { super(message) } }

export class Auth {
    readonly mode: "on" | "off"
    private now: () => number
    constructor(private o: AuthOpts) {
        if (o.mode === "off" && o.production) throw new Error("AUTH=off is not allowed when NODE_ENV=production. Configure Sign in with Slack (SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, SLACK_REDIRECT_URI).")
        this.mode = o.mode; this.now = o.now ?? Date.now
    }
    get enabled() { return this.mode === "on" }
    get loginConfigured() { return !!this.o.slack }
    private get fx() { return this.o.fetchImpl ?? fetch }

    /* ---------- users and roles ---------- */
    private rowToUser = (r: { id: number; email: string; name: string; role: string; slack_id: string | null }): Principal => ({ id: r.id, email: r.email, name: r.name, role: isRole(r.role) ? r.role : "viewer", slackId: r.slack_id ?? undefined })
    users() { return this.o.db.all<{ id: number; email: string; name: string; role: string; slack_id: string | null; pd_user_id: number | null; created_at: string; last_login: string | null }>("SELECT * FROM users ORDER BY id").map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, slackId: u.slack_id, pdUserId: u.pd_user_id, createdAt: u.created_at, lastLogin: u.last_login })) }
    private upsert(email: string, name: string, slackId?: string): Principal {
        const db = this.o.db, e = email.toLowerCase(), at = new Date(this.now()).toISOString()
        const row = db.get<{ id: number; email: string; name: string; role: string; slack_id: string | null }>("SELECT * FROM users WHERE email = ?", e)
        if (row) { db.run("UPDATE users SET name = ?, slack_id = COALESCE(?, slack_id), last_login = ? WHERE id = ?", name || row.name, slackId ?? null, at, row.id); return this.rowToUser({ ...row, name: name || row.name }) }
        // First sign-in. Admin if listed, or the very first user when the workspace is pinned (SLACK_TEAM_ID) or in dev; else the default role.
        const none = !db.get("SELECT 1 AS x FROM users LIMIT 1"), pinned = !!this.o.slack?.teamId || !this.o.production
        const role: Role = this.o.admins?.map((a) => a.toLowerCase()).includes(e) ? "admin" : none && pinned ? "admin" : this.o.defaultRole ?? "viewer"
        const r = db.run("INSERT INTO users (email, name, slack_id, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?)", e, name || e, slackId ?? null, role, at, at)
        return { id: Number(r.lastInsertRowid), email: e, name: name || e, role, slackId }
    }
    setRole(actor: Principal, userId: number, role: Role) {
        if (!isRole(role)) throw new AuthError(400, "role must be viewer, agent or admin")
        const db = this.o.db, u = db.get<{ id: number; role: string; email: string }>("SELECT id, role, email FROM users WHERE id = ?", userId)
        if (!u) throw new AuthError(404, "no such user")
        if (u.role === "admin" && role !== "admin" && (db.get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'")?.n ?? 0) <= 1) throw new AuthError(409, "cannot demote the last admin")
        db.run("UPDATE users SET role = ? WHERE id = ?", role, userId)
        this.audit(actor.email, "role.change", u.email, undefined, 200, { from: u.role, to: role })
        return { id: userId, role }
    }

    /* ---------- sessions: random id in an HttpOnly cookie, only its hash stored; per-session CSRF token ---------- */
    createSession(userId: number) {
        const sid = randomBytes(32).toString("base64url"), csrf = randomBytes(24).toString("base64url"), t = this.now(), ttl = this.o.ttlMs ?? 12 * 3_600_000
        this.o.db.run("INSERT INTO sessions (id, user_id, csrf, expires, created) VALUES (?, ?, ?, ?, ?)", sha(sid), userId, csrf, t + ttl, t)
        this.o.db.run("DELETE FROM sessions WHERE expires < ?", t)
        return { sid, csrf, expires: t + ttl }
    }
    destroySession(sid: string) { this.o.db.run("DELETE FROM sessions WHERE id = ?", sha(sid)) }
    /** Resolve a session id to its user (role is read fresh, so a demotion applies on the next request). */
    lookup(sid: string | undefined): { user: Principal; csrf: string } | null {
        if (!sid) return null
        const r = this.o.db.get<{ csrf: string; expires: number; id: number; email: string; name: string; role: string; slack_id: string | null }>("SELECT s.csrf, s.expires, u.id, u.email, u.name, u.role, u.slack_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?", sha(sid))
        if (!r || r.expires < this.now()) return null
        return { user: this.rowToUser(r), csrf: r.csrf }
    }

    /* ---------- Sign in with Slack ---------- */
    loginUrl(): { url: string; state: string } {
        const s = this.o.slack; if (!s) throw new AuthError(503, "Sign in with Slack is not configured (SLACK_CLIENT_ID / SLACK_CLIENT_SECRET / SLACK_REDIRECT_URI)")
        const state = randomBytes(16).toString("base64url")
        const q = new URLSearchParams({ response_type: "code", scope: "openid email profile", client_id: s.clientId, redirect_uri: s.redirectUri, state, ...(s.teamId ? { team: s.teamId } : {}) })
        return { url: "https://slack.com/openid/connect/authorize?" + q, state }
    }
    async finishLogin(code: string, state: string, cookieState: string | undefined): Promise<{ user: Principal; session: ReturnType<Auth["createSession"]> }> {
        const s = this.o.slack; if (!s) throw new AuthError(503, "Sign in with Slack is not configured")
        if (!state || !cookieState || !same(state, cookieState)) throw new AuthError(400, "login state mismatch; start again")
        if (!code) throw new AuthError(400, "missing code")
        const tok = await (await this.fx("https://slack.com/api/openid.connect.token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: s.clientId, client_secret: s.clientSecret, redirect_uri: s.redirectUri }) })).json().catch(() => ({})) as { ok?: boolean; access_token?: string; error?: string }
        if (!tok.ok || !tok.access_token) throw new AuthError(401, `Slack sign-in failed: ${tok.error ?? "no token"}`)
        const me = await (await this.fx("https://slack.com/api/openid.connect.userInfo", { headers: { Authorization: `Bearer ${tok.access_token}` } })).json().catch(() => ({})) as Record<string, any>
        if (!me.ok || !me.email) throw new AuthError(401, `Slack sign-in failed: ${me.error ?? "no email on the account"}`)
        if (me.email_verified === false) throw new AuthError(403, "Your Slack email is not verified")
        const team = me["https://slack.com/team_id"]
        if (s.teamId && team !== s.teamId) throw new AuthError(403, "That Slack workspace is not allowed")
        const user = this.upsert(String(me.email), String(me.name ?? ""), me["https://slack.com/user_id"] ?? me.sub)
        this.audit(user.email, "login", undefined, undefined, 200, { role: user.role })
        return { user, session: this.createSession(user.id) }
    }

    /* ---------- audit ---------- */
    audit(actor: string, action: string, target?: string, ip?: string, status?: number, detail?: unknown) {
        this.o.db.run("INSERT INTO audit_log (at, actor, action, target, ip, status, detail) VALUES (?, ?, ?, ?, ?, ?, ?)", new Date(this.now()).toISOString(), actor, action, target ?? null, ip ?? null, status ?? null, detail === undefined ? null : JSON.stringify(redactDeep(detail)).slice(0, 20_000))
    }
    auditList(limit = 200) { return this.o.db.all<{ id: number; at: string; actor: string; action: string; target: string | null; ip: string | null; status: number | null; detail: string | null }>("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", Math.min(limit, 1000)).map((r) => ({ ...r, detail: r.detail ? JSON.parse(r.detail) : null })) }

    /* ---------- middleware ---------- */
    cookieOpts() { return { httpOnly: true, sameSite: "Lax" as const, path: "/", secure: !!this.o.production } }
    principal(c: Context): { user: Principal; csrf: string } | null {
        if (!this.enabled) return { user: DEV_USER, csrf: "dev" }
        return this.lookup(getCookie(c, "sid"))
    }
    /** Gate: session, minimum role for the route, CSRF header on writes, then audit every write with before/after config. */
    guard(prefix: string, opts: { audit?: boolean } = {}): MiddlewareHandler {
        return async (c, next) => {
            const path = c.req.path.slice(prefix.length) || "/", method = c.req.method
            const p = this.principal(c)
            if (!p) return c.json({ error: "sign_in_required" }, 401)
            const need = minRole(method, path)
            if (ROLE_RANK[p.user.role] < ROLE_RANK[need]) { this.audit(p.user.email, `denied ${method} ${path}`, undefined, clientIp(c, this.o.trustProxy), 403, { need, have: p.user.role }); return c.json({ error: "forbidden", need }, 403) }
            const write = method !== "GET" && method !== "HEAD" && method !== "OPTIONS"
            if (write && this.enabled && !same(c.req.header("x-csrf-token") ?? "", p.csrf)) return c.json({ error: "csrf_token_invalid" }, 403)
            c.set("principal" as never, p.user as never)
            if (!write || opts.audit === false) return next()
            const before = this.o.snapshot?.(), body = await c.req.json().catch(() => undefined)
            await next()
            const after = this.o.snapshot?.(), diff = before && after ? changed(before, after) : undefined
            this.audit(p.user.email, `${method} ${path}`, targetOf(body), clientIp(c, this.o.trustProxy), c.res.status, { body, ...(diff && Object.keys(diff.before).length ? diff : {}) })
        }
    }
}
const targetOf = (b: unknown) => { const o = (b ?? {}) as Record<string, unknown>; const t = o.leadId ?? o.id ?? o.channel ?? (Array.isArray(o.ids) ? `${o.ids.length} leads` : undefined); return t == null ? undefined : String(t) }
/** Top-level keys whose value changed, before and after (both already redacted by audit()). */
export function changed(a: Record<string, unknown>, b: Record<string, unknown>) {
    const before: Record<string, unknown> = {}, after: Record<string, unknown> = {}
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) { before[k] = a[k]; after[k] = b[k] }
    return { before, after }
}
export function authFromEnv(env: Record<string, string | undefined>, db: Db, snapshot?: () => Record<string, unknown>, fetchImpl?: typeof fetch): Auth {
    const production = env.NODE_ENV === "production", mode = env.AUTH ? (env.AUTH === "on" ? "on" : "off") : production ? "on" : "off"
    const slack = env.SLACK_CLIENT_ID && env.SLACK_CLIENT_SECRET && env.SLACK_REDIRECT_URI ? { clientId: env.SLACK_CLIENT_ID, clientSecret: env.SLACK_CLIENT_SECRET, redirectUri: env.SLACK_REDIRECT_URI, teamId: env.SLACK_TEAM_ID } : undefined
    if (mode === "on" && !slack && production) throw new Error("AUTH is on but Sign in with Slack is not configured: set SLACK_CLIENT_ID, SLACK_CLIENT_SECRET and SLACK_REDIRECT_URI")
    return new Auth({ db, mode, production, slack, admins: (env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean), trustProxy: trustProxyFrom(env.TRUST_PROXY), defaultRole: isRole(env.DEFAULT_ROLE) ? env.DEFAULT_ROLE : "viewer", snapshot, fetchImpl })
}
