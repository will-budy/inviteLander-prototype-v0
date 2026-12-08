import { clientIp } from "./clientip.ts"
import { staticSpa } from "./static.ts"
import { Hono, type Context } from "hono"
import { cors } from "hono/cors"
import { z } from "zod"
import { EMAIL, FREE_MAIL, getQuestionSet, validateAnswers, type Answers } from "../shared/forms.ts"
import { isAllowedPhone } from "../shared/phone.ts"
import { FAKE_CODE, type Outbox } from "./adapters/fake.ts"
import { RateLimiter } from "./ratelimit.ts"
import { signToken, verifyToken } from "./token.ts"
import type { Crm, InviteRequest, Notifier, SmsVerifier, Store } from "./types.ts"
import type { Syncer } from "./worker.ts"
import { logger } from "./log.ts"
import { metrics } from "./metrics.ts"

import type { Tower } from "./tower/service.ts"
import { towerRoutes } from "./tower/routes.ts"
import type { Captcha } from "./captcha.ts"
import { verifyTwilioSignature } from "./messenger.ts"
import { Auth, AuthError, isRole, redactDeep } from "./auth.ts"
import { getCookie, setCookie, deleteCookie } from "hono/cookie"
import { pipedriveAuthUrl, pipedriveExchange, signState, slackExchange, slackInstallUrl, verifySlackSignature, verifyState, type AppCreds } from "./oauth.ts"

export type Deps = {
    /** trusted proxy hops in front of this server (see server/clientip.ts) */ trustProxy?: number
    /** directory of the built SPA to serve (production single-container deploys) */ staticDir?: string
    /** env-based credentials readiness for the tower (names only, never values) */ readiness?: () => unknown
    /** Optional local control tower: when its Slack rules are active it replaces the legacy notifier. */
    tower?: Tower
    sms: SmsVerifier
    crm: Crm
    notifier: Notifier
    store: Store
    secret: string
    allowedOrigins: string[]
    /** which providers are fake/real, shown to the page so testers know what is live */
    modes: { sms: string; crm: string; notify: string }
    /** present only when something is faked; powers the dev console */
    outbox?: Outbox
    devRoutes: boolean
    /** Durable outbox: when present, CRM + Slack work for a request is a retryable job instead of one inline attempt. */
    runtime?: Syncer
    now?: () => number
    /** Sign in with Slack + roles + audit. Absent = legacy open mode (loopback-only tower), used by older tests. */
    auth?: Auth
    /** OAuth apps for one-click install: Slack (bot token) and Pipedrive (bearer + refresh). */
    oauth?: { slack?: AppCreds; pipedrive?: AppCreds }
    fetchImpl?: typeof fetch
    /** Bot check for the public form endpoints (Turnstile); absent = off. */
    captcha?: Captcha
    /** Twilio auth token, used only to verify delivery-receipt signatures */
    messagingAuthToken?: string
}

const HOUR = 3_600_000
const TOKEN_TTL = 30 * 60_000

const phoneSchema = z.string().refine(isAllowedPhone, "invalid_phone")
const sendCodeBody = z.object({ phone: phoneSchema, captchaToken: z.string().max(2048).optional() })
const verifyBody = z.object({ phone: phoneSchema, code: z.string().regex(/^\d{6}$/) })
const submitBody = z.object({
    phone: phoneSchema,
    token: z.string(),
    questionSet: z.string(),
    answers: z.record(z.string(), z.unknown()),
    meta: z.object({ layout: z.string().max(20).optional(), choiceStyle: z.string().max(20).optional(), verify: z.string().max(20).optional() }).optional(),
})
const leadBody = z.object({
    questionSet: z.string(),
    answers: z.record(z.string(), z.unknown()),
    meta: submitBody.shape.meta,
    website: z.string().optional(), // honeypot
    captchaToken: z.string().max(2048).optional(),
})
const extraBody = z.object({ phone: phoneSchema, token: z.string(), name: z.string().trim().max(120).optional(), email: z.string().trim().max(200).optional() })

export function createApp(d: Deps) {
    const now = d.now ?? Date.now
    const limiter = new RateLimiter(now)
    const app = new Hono()
    const ip = (c: Context) => clientIp(c, d.trustProxy)
    const fail = (c: Context, status: 400 | 401 | 404 | 422 | 429 | 502, error: string, extra: object = {}) => c.json({ error, ...extra }, status)
    const log = (msg: string, err?: unknown) => logger.error(msg, err)

    app.use("/api/*", cors({ origin: d.allowedOrigins, allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["Content-Type", "X-CSRF-Token"], credentials: true }))

    app.use("/api/*", async (c, next) => { await next(); metrics.inc("http_requests_total", { status: String(c.res.status).slice(0, 1) + "xx" }) })
    app.get("/api/health", (c) => c.json({ ok: true }))
    app.get("/api/healthz", (c) => c.json({ ok: true }))   // liveness: the process answers
    // Readiness: the database answers and, when the background runtime exists, its scheduler has ticked recently.
    app.get("/api/readyz", (c) => {
        try { d.tower?.db.get("SELECT 1") } catch { return c.json({ ok: false, reason: "database" }, 503) }
        const age = d.tower?.health?.heartbeatAge(); if (age !== undefined && age > 3 * 60_000) return c.json({ ok: false, reason: "scheduler stalled", ageMs: age }, 503)
        return c.json({ ok: true })
    })
    // Metrics: loopback only, or a bearer METRICS_TOKEN when exposed.
    app.get("/api/metrics", (c) => {
        const host = (c.req.header("host") ?? "").replace(/:\d+$/, ""), tok = process.env.METRICS_TOKEN
        if (tok ? c.req.header("authorization") !== `Bearer ${tok}` : !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)) return c.json({ error: "forbidden" }, 403)
        const q = d.tower?.queue.stats(), open = d.tower?.health?.open() ?? []
        return c.text(metrics.render({ jobs_pending: q?.pending ?? 0, jobs_dead: q?.dead ?? 0, jobs_oldest_pending_seconds: Math.round((q?.oldestPendingAgeMs ?? 0) / 1000), alerts_open: open.length, alerts_critical: open.filter((a) => a.severity === "critical").length }), 200, { "content-type": "text/plain; version=0.0.4" })
    })

    // What is live vs faked, so the page can say so (and show the test code in fake mode).
    app.get("/api/config", (c) => c.json({ modes: d.modes, testCode: d.modes.sms === "fake" ? FAKE_CODE : undefined, devRoutes: d.devRoutes, captcha: d.captcha ? { provider: d.captcha.provider, siteKey: d.captcha.siteKey } : undefined }))

    app.post("/api/send-code", async (c) => {
        const body = sendCodeBody.safeParse(await c.req.json().catch(() => null))
        if (!body.success) return fail(c, 400, "invalid_phone")
        if (!limiter.hit("send:" + body.data.phone, 5, HOUR) || !limiter.hit("send-ip:" + ip(c), 30, HOUR)) return fail(c, 429, "rate_limited")
        if (d.captcha && !(await d.captcha.verify(body.data.captchaToken, ip(c)))) return fail(c, 400, "captcha_failed")
        try { await d.sms.start(body.data.phone) } catch (e) { log("sms.start failed", e); return fail(c, 502, "sms_unavailable") }
        return c.json({ ok: true })
    })

    app.post("/api/verify-code", async (c) => {
        const body = verifyBody.safeParse(await c.req.json().catch(() => null))
        if (!body.success) return fail(c, 400, "invalid_code")
        if (!limiter.hit("verify:" + body.data.phone, 10, HOUR)) return fail(c, 429, "rate_limited")
        let ok = false
        try { ok = await d.sms.check(body.data.phone, body.data.code) } catch (e) { log("sms.check failed", e); return fail(c, 502, "sms_unavailable") }
        if (!ok) return fail(c, 400, "invalid_code")
        return c.json({ ok: true, token: await signToken(d.secret, { phone: body.data.phone, exp: now() + TOKEN_TTL }) })
    })

    async function authorized(phone: string, token: string) {
        const t = await verifyToken(d.secret, token, now())
        return !!t && t.phone === phone
    }

    type Meta = z.infer<typeof submitBody>["meta"]

    // Slack: the control tower's rules when active (channel, template, delivery log), else the configured Notifier.
    async function notify(r: InviteRequest, kind: "new" | "updated", what: string) {
        if (d.tower?.slackActive()) {
            const out = await d.tower.onRequest(r, r.crm, kind)
            if (out.some((x) => x.status === "failed" && x.purpose !== "dm")) throw new Error("tower delivery failed")
        } else if (kind === "new") await d.notifier.newRequest(r, r.crm)
        else await d.notifier.requestUpdated(r, r.crm, what)
    }

    // Store first, then CRM, then Slack: a downstream outage must never lose a request.
    // Shared by the verified invite flow (/submit) and the unverified Senior Living intake (/lead).
    async function persist(base: { key: string; phone?: string; verified: boolean; questionSet: string; answers: Answers; meta: Meta }) {
        const ts = new Date(now()).toISOString()
        const existing = await d.store.get(base.key)
        const source = { questionSet: base.questionSet, ...base.meta }
        const r: InviteRequest = existing
            ? { ...existing, answers: base.answers, source, updatedAt: ts, errors: [], ...(base.phone ? { phone: base.phone } : {}) }
            : { id: crypto.randomUUID(), key: base.key, phone: base.phone, verified: base.verified, createdAt: ts, updatedAt: ts, source, answers: base.answers }
        await d.store.put(r)
        const status = d.tower?.lifecycle.ensure(r).token
        if (d.runtime) { const out = await d.runtime.syncNow(r, existing ? "updated" : "new", "answers resubmitted"); if (!existing) await d.tower?.lifecycle.confirm(out).catch((e) => log("confirmation text failed", e)); return { r: out, duplicate: !!existing, status } }
        try {
            if (existing?.crm) await d.crm.updateLead(existing.crm, r)
            else { r.crm = await d.crm.createLead(r); await d.store.put(r) }
        } catch (e) { log("crm failed", e); (r.errors ??= []).push("crm") }
        try { await notify(r, existing ? "updated" : "new", "answers resubmitted") } catch (e) { log("notify failed", e); (r.errors ??= []).push("notify") }
        if (r.errors?.length) await d.store.put(r)
        if (!existing) await d.tower?.lifecycle.confirm(r).catch((e) => log("confirmation text failed", e))
        return { r, duplicate: !!existing, status }
    }

    app.post("/api/submit", async (c) => {
        const body = submitBody.safeParse(await c.req.json().catch(() => null))
        if (!body.success) return fail(c, 400, "invalid_request")
        if (!limiter.hit("write-ip:" + ip(c), 30, HOUR)) return fail(c, 429, "rate_limited")
        const { phone, token, questionSet, meta } = body.data
        if (!(await authorized(phone, token))) return fail(c, 401, "not_verified")
        const set = getQuestionSet(questionSet)
        if (!set || set.verifyPhone === false) return fail(c, 400, "unknown_question_set")
        const v = validateAnswers(set, body.data.answers)
        if (!v.ok) return fail(c, 422, "invalid_answers", { fields: v.errors })
        const { r, duplicate, status } = await persist({ key: phone, phone, verified: true, questionSet, answers: v.answers, meta })
        return c.json({ ok: true, id: r.id, duplicate, status })
    })

    // Senior Living intake: no phone verification (phone is optional there), so it is keyed by email and guarded
    // by a tighter per-IP limit plus a honeypot field that real visitors never see or fill.
    app.post("/api/lead", async (c) => {
        const body = leadBody.safeParse(await c.req.json().catch(() => null))
        if (!body.success) return fail(c, 400, "invalid_request")
        if (!limiter.hit("lead-ip:" + ip(c), 10, HOUR)) return fail(c, 429, "rate_limited")
        if (body.data.website) return c.json({ ok: true, id: "ignored", duplicate: false }) // honeypot tripped: pretend success
        if (d.captcha && !(await d.captcha.verify(body.data.captchaToken, ip(c)))) return fail(c, 400, "captcha_failed")
        const set = getQuestionSet(body.data.questionSet)
        if (!set || set.verifyPhone !== false) return fail(c, 400, "unknown_question_set")
        const v = validateAnswers(set, body.data.answers)
        if (!v.ok) return fail(c, 422, "invalid_answers", { fields: v.errors })
        const email = String(v.answers.email ?? "").toLowerCase()
        if (!limiter.hit("lead-email:" + email, 3, HOUR)) return fail(c, 429, "rate_limited")   // one person re-submitting in a loop
        const phone = typeof v.answers.phone === "string" && v.answers.phone ? v.answers.phone : undefined
        const { r, duplicate, status } = await persist({ key: "email:" + email, phone, verified: false, questionSet: set.id, answers: v.answers, meta: body.data.meta })
        return c.json({ ok: true, id: r.id, duplicate, status })
    })

    // Optional name + work email from the thank-you screen (used when the form didn't already ask).
    app.post("/api/extra", async (c) => {
        const body = extraBody.safeParse(await c.req.json().catch(() => null))
        if (!body.success) return fail(c, 400, "invalid_request")
        if (!limiter.hit("write-ip:" + ip(c), 30, HOUR)) return fail(c, 429, "rate_limited")
        const { phone, token, name, email } = body.data
        if (!(await authorized(phone, token))) return fail(c, 401, "not_verified")
        const r = await d.store.get(phone)
        if (!r) return fail(c, 404, "no_request")
        const errors: Record<string, string> = {}
        if (email && (!EMAIL.test(email) || FREE_MAIL.test(email))) errors.email = "Please use a valid work email."
        if (Object.keys(errors).length) return fail(c, 422, "invalid_answers", { fields: errors })
        if (!name && !email) return c.json({ ok: true })
        const next: InviteRequest = { ...r, ...(name ? { name } : {}), ...(email ? { email } : {}), updatedAt: new Date(now()).toISOString() }
        await d.store.put(next)
        if (d.runtime) { await d.runtime.syncNow(next, "updated", "contact details added"); return c.json({ ok: true }) }
        try { if (next.crm) await d.crm.updateLead(next.crm, next) } catch (e) { log("crm failed", e); (next.errors ??= []).push("crm") }
        try { await notify(next, "updated", "contact details added") } catch (e) { log("notify failed", e); (next.errors ??= []).push("notify") }
        if (next.errors?.length) await d.store.put(next)
        return c.json({ ok: true })
    })

    /* ---------- identity ---------- */
    const auth = d.auth
    if (auth) {
        app.get("/api/auth/me", (c) => { const p = auth.principal(c); return c.json({ enabled: auth.enabled, loginConfigured: auth.loginConfigured, user: p?.user ?? null, csrf: p?.csrf ?? null }) })
        app.get("/api/auth/login", (c) => {
            try { const { url, state } = auth.loginUrl(); setCookie(c, "oauth_state", state, { ...auth.cookieOpts(), maxAge: 600 }); return c.redirect(url) } catch (e) { return c.json({ error: (e as Error).message }, (e as AuthError).status === 503 ? 503 : 400) }
        })
        app.get("/api/auth/callback", async (c) => {
            if (c.req.query("error")) return c.redirect("/?view=tower&login_error=" + encodeURIComponent(c.req.query("error")!))
            try {
                const r = await auth.finishLogin(c.req.query("code") ?? "", c.req.query("state") ?? "", getCookie(c, "oauth_state"))
                deleteCookie(c, "oauth_state", { path: "/" }); setCookie(c, "sid", r.session.sid, { ...auth.cookieOpts(), maxAge: Math.floor((r.session.expires - now()) / 1000) })
                return c.redirect("/?view=tower")
            } catch (e) { return c.redirect("/?view=tower&login_error=" + encodeURIComponent((e as Error).message)) }
        })
        app.post("/api/auth/logout", (c) => { const sid = getCookie(c, "sid"); if (sid) auth.destroySession(sid); deleteCookie(c, "sid", { path: "/" }); return c.json({ ok: true }) })
        app.use("/api/tower/*", auth.guard("/api/tower"))
        if (d.devRoutes) app.use("/api/dev/*", auth.guard("/api/dev", { audit: false }))
        app.get("/api/tower/users", (c) => c.json({ users: auth.users() }))
        app.post("/api/tower/users/role", async (c) => {
            const b = (await c.req.json().catch(() => ({}))) as { id?: number; role?: string }, me = auth.principal(c)!.user
            try { if (!isRole(b.role)) return c.json({ error: "role must be viewer, agent or admin" }, 400); return c.json(auth.setRole(me, Number(b.id), b.role)) } catch (e) { return c.json({ error: (e as Error).message }, ((e as AuthError).status ?? 400) as 400) }
        })
        app.get("/api/tower/audit", (c) => c.json({ audit: auth.auditList(Number(c.req.query("limit") ?? 200)) }))

        // One-click installs. Start = admin-only (returns the authorize URL); callback = admin session + signed state bound to that admin.
        const oauthStart = (kind: "slack" | "pipedrive") => (c: Context) => {
            const app_ = d.oauth?.[kind]; if (!app_) return c.json({ error: `${kind} OAuth app is not configured (${kind.toUpperCase()}_CLIENT_ID/_CLIENT_SECRET/_REDIRECT_URI)` }, 503)
            const me = auth.principal(c)!.user, state = signState(d.secret, kind, me.id, now())
            return c.json({ url: kind === "slack" ? slackInstallUrl(app_, state) : pipedriveAuthUrl(app_, state) })
        }
        app.get("/api/tower/slack/oauth/start", oauthStart("slack"))
        app.get("/api/tower/pipedrive/oauth/start", oauthStart("pipedrive"))
        const oauthCallback = (kind: "slack" | "pipedrive") => async (c: Context) => {
            const back = (q: string) => c.redirect(`/?view=tower&tab=${kind === "slack" ? "slack" : "setup"}&${q}`), p = auth.principal(c)
            if (!p) return c.redirect("/?view=tower&login_error=" + encodeURIComponent("Sign in first, then connect again"))
            if (p.user.role !== "admin") return back("oauth_error=" + encodeURIComponent("Only admins can connect integrations"))
            if (c.req.query("error")) return back("oauth_error=" + encodeURIComponent(c.req.query("error")!))
            if (!verifyState(d.secret, c.req.query("state"), kind, p.user.id, now())) return back("oauth_error=" + encodeURIComponent("Connection state expired or did not match; start again"))
            const app_ = d.oauth?.[kind]; if (!app_ || !d.tower) return back("oauth_error=not%20configured")
            try {
                if (kind === "slack") { const r = await slackExchange(app_, c.req.query("code") ?? "", d.fetchImpl); await d.tower.connectSlack({ botToken: r.botToken, remember: true }); auth.audit(p.user.email, "slack.install", r.teamName || r.teamId, undefined, 200, { scope: r.scope }) }
                else { const r = await pipedriveExchange(app_, c.req.query("code") ?? "", d.fetchImpl, now()); await d.tower.connectPipedrive({ oauth: r, remember: true }); auth.audit(p.user.email, "pipedrive.install", r.apiDomain, undefined, 200) }
                return back("connected=" + kind)
            } catch (e) { auth.audit(p.user.email, `${kind}.install`, undefined, undefined, 400, { error: (e as Error).message }); return back("oauth_error=" + encodeURIComponent((e as Error).message)) }
        }
        app.get("/api/slack/oauth/callback", oauthCallback("slack"))
        app.get("/api/pipedrive/oauth/callback", oauthCallback("pipedrive"))
    }

    // Slack HTTP interactivity (Request URL for button clicks when Socket Mode is not used, e.g. several instances behind a load balancer).
    // Verified by signature + 5-minute window; processed inline up to 2.5s (Slack expects a reply in 3s), retries de-duplicated.
    if (d.tower) app.post("/api/slack/interactivity", async (c) => {
        const raw = await c.req.text()
        const v = verifySlackSignature(d.tower!.slackSigningSecret(), c.req.header("x-slack-request-timestamp"), c.req.header("x-slack-signature"), raw, now())
        if (!v.ok) { metrics.inc("slack_interactivity_rejected_total", { reason: v.reason.replace(/\W+/g, "_") }); return c.json({ error: v.reason }, 401) }
        let payload: any = null; try { payload = JSON.parse(new URLSearchParams(raw).get("payload") ?? "null") } catch { /* handled below */ }
        if (!payload || typeof payload !== "object") return c.json({ error: "bad payload" }, 400)
        const key = String(payload.trigger_id ?? `${payload.container?.message_ts ?? ""}:${payload.actions?.[0]?.action_ts ?? ""}`), seen = d.tower!.db.kvGet<string[]>("slack.seen") ?? []
        if (seen.includes(key)) return c.body(null, 200)   // Slack retry of something already handled
        d.tower!.db.kvSet("slack.seen", [...seen, key].slice(-300))
        const work = d.tower!.interactive(payload).catch((e) => logger.error("interactivity failed", e))
        await Promise.race([work, new Promise((r) => setTimeout(r, 2500))])
        return c.body(null, 200)
    })

    // Form funnel analytics: anonymous step events (a random per-visit id, no answers, no contact details). Always 204.
    if (d.tower) app.post("/api/analytics", async (c) => {
        const b = (await c.req.json().catch(() => null)) as { sid?: string; set?: string; step?: string; detail?: string } | null
        if (!limiter.hit("analytics-ip:" + ip(c), 600, HOUR)) return c.body(null, 204)
        const STEPS = ["view", "start", "phone", "code", "questions", "question", "submit", "done", "error"]
        if (b && typeof b.sid === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(b.sid) && typeof b.step === "string" && STEPS.includes(b.step))
            d.tower!.db.run("INSERT INTO funnel_events (at, sid, set_id, step, detail) VALUES (?, ?, ?, ?, ?)", new Date(now()).toISOString(), b.sid, getQuestionSet(String(b.set ?? "")) ? b.set : null, b.step, typeof b.detail === "string" ? b.detail.replace(/[^\w .:-]/g, "").slice(0, 60) : null)
        return c.body(null, 204)
    })

    // Requester-facing status page: unguessable token, plain-language state only (no personal data), rate-limited per IP.
    if (d.tower) app.get("/api/status/:token", (c) => {
        if (!limiter.hit("status-ip:" + ip(c), 120, HOUR)) return fail(c, 429, "rate_limited")
        const s = d.tower!.lifecycle.publicStatus(c.req.param("token")); return s ? c.json(s) : fail(c, 404, "not_found")
    })
    // Twilio delivery receipts: form-encoded, signed with X-Twilio-Signature over the exact public URL we gave as StatusCallback.
    if (d.tower) app.post("/api/messaging/twilio/status", async (c) => {
        const params = Object.fromEntries(new URLSearchParams(await c.req.text())), base = d.tower!.publicUrl?.replace(/\/$/, "")
        if (!base || !verifyTwilioSignature(d.messagingAuthToken, base + "/api/messaging/twilio/status", params, c.req.header("x-twilio-signature"))) return c.json({ error: "bad signature" }, 403)
        if (params.MessageSid && params.MessageStatus) d.tower!.lifecycle.receipt(params.MessageSid, params.MessageStatus, params.ErrorCode)
        return c.body(null, 204)
    })

    if (d.tower) app.route("/api/tower", towerRoutes(d.tower, { loopbackOnly: !auth?.enabled, readiness: d.readiness }))
    // Pipedrive webhook receiver: reachable from outside (tunnel), so it is not behind the tower's localhost guard; it needs HTTP basic auth.
    if (d.tower) {
        let win = { at: Date.now(), n: 0 }
        app.post("/api/webhooks/pipedrive", async (c) => {
            if (Date.now() - win.at > 60_000) win = { at: Date.now(), n: 0 }
            if (++win.n > 300) return c.json({ error: "too many requests" }, 429, { "retry-after": "60" })   // Pipedrive retries 429s
            const text = await c.req.text()
            if (text.length > 256 * 1024) return c.json({ error: "payload too large" }, 413)
            let parsed: unknown = null; try { parsed = JSON.parse(text) } catch { /* handled as 400 by the receiver */ }
            const r = await d.tower!.automation.receiveWebhook(c.req.header("authorization"), parsed)
            return c.json(r.body, r.status as 200 | 400 | 401 | 404)
        })
    }
    if (d.devRoutes) {
        app.get("/api/dev/outbox", (c) => c.json({ events: d.outbox?.list() ?? [] }))
        app.get("/api/dev/requests", async (c) => c.json({ requests: await d.store.list() }))
        app.post("/api/dev/reset", (c) => { d.outbox?.clear(); return c.json({ ok: true }) })
    }

    if (d.staticDir) app.use("*", staticSpa(d.staticDir))
    return app
}
