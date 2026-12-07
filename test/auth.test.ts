import assert from "node:assert/strict"
import { test } from "node:test"
import { Hono } from "hono"
import { Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { createApp } from "../server/app.ts"
import { Auth, PUBLIC_ROUTES, authFromEnv, minRole, redactDeep, type Role } from "../server/auth.ts"
import { Db } from "../server/db/db.ts"
import { signState, slackSignature, verifySlackSignature, verifyState, pipedriveRefresh } from "../server/oauth.ts"
import { fakePipedrive } from "../server/tower/fake-pipedrive.ts"
import { fakeSlack } from "../server/tower/fake-slack.ts"
import { PipedriveClient } from "../server/tower/pipedrive.ts"
import { Tower } from "../server/tower/service.ts"

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } })
const APP = { clientId: "cid", clientSecret: "csecret", redirectUri: "https://app.example.com/cb" }

async function rig(o: { team?: string } = {}) {
    const db = new Db(":memory:"); let clock = 1_700_000_000_000
    const slackFake = fakeSlack(), pdFake = fakePipedrive()
    const seen: string[] = []
    const towerFetch = (async (url: any, init: any) => {
        const u = String(url); seen.push(u)
        if (u.includes("oauth.v2.access")) return json({ ok: true, access_token: "xoxb-installed-token", team: { id: "T1", name: "Budy" }, scope: "chat:write" })
        if (u.includes("oauth.pipedrive.com/oauth/token")) return json({ access_token: "pd-access", refresh_token: "pd-refresh-secret", expires_in: 3600, api_domain: "https://acme.pipedrive.com" })
        if (u.includes("pipedrive.com")) return pdFake.fetch(url, init)
        return slackFake.fetch(url, init)
    }) as typeof fetch
    const tower = new Tower({ store: new MemoryStore(), db, key: Buffer.alloc(32, 7), fetchImpl: towerFetch, pdApp: APP })
    let idp = { email: "will@budy.bot", name: "Will", team: "T1", verified: true as boolean | undefined }
    const idpFetch = (async (url: any) => {
        const u = String(url)
        if (u.endsWith("openid.connect.token")) return json({ ok: true, access_token: "idp-token" })
        if (u.endsWith("openid.connect.userInfo")) return json({ ok: true, email: idp.email, name: idp.name, email_verified: idp.verified, "https://slack.com/team_id": idp.team, "https://slack.com/user_id": "U_" + idp.name })
        return json({ ok: false, error: "unexpected" })
    }) as typeof fetch
    const auth = new Auth({ db, mode: "on", slack: { clientId: "cid", clientSecret: "cs", redirectUri: "https://app.example.com/api/auth/callback", teamId: o.team ?? "T1" }, fetchImpl: idpFetch, now: () => clock, snapshot: () => tower.configSnapshot() })
    const app = createApp({ sms: fakeSms(new Outbox()), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), store: new MemoryStore(), tower, auth, oauth: { slack: APP, pipedrive: APP }, fetchImpl: towerFetch, secret: "test-secret", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false, now: () => clock })
    /** Sign in through the real login + callback routes; returns the session cookie and CSRF token. */
    async function login(who: Partial<typeof idp> = {}) {
        idp = { ...idp, ...who }
        const l = await app.request("/api/auth/login"); assert.equal(l.status, 302)
        const state = new URL(l.headers.get("location")!).searchParams.get("state")!, stateCookie = /oauth_state=([^;]+)/.exec(l.headers.get("set-cookie")!)![1]!
        const cb = await app.request(`/api/auth/callback?code=c0de&state=${state}`, { headers: { cookie: `oauth_state=${stateCookie}` } })
        const sid = /sid=([^;]+)/.exec(cb.headers.get("set-cookie") ?? "")?.[1]
        const me = sid ? ((await (await app.request("/api/auth/me", { headers: { cookie: `sid=${sid}` } })).json()) as any) : undefined
        return { cb, sid, cookie: `sid=${sid}`, csrf: me?.csrf as string, me }
    }
    const call = (s: { cookie: string; csrf: string } | undefined, method: string, path: string, body?: unknown, extra: Record<string, string> = {}) => app.request(path, { method, headers: { host: "app.example.com", "content-type": "application/json", ...(s ? { cookie: s.cookie, "x-csrf-token": s.csrf } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) })
    return { db, tower, auth, app, login, call, advance: (ms: number) => { clock += ms }, now: () => clock, seen, slackFake, pdFake, idp: (x: Partial<typeof idp>) => { idp = { ...idp, ...x } } }
}

test("sign in with Slack: state check, workspace pin, verified email, first user admin then viewer; logout and expiry end the session", async () => {
    const r = await rig()
    const a = await r.login(); assert.equal(a.cb.status, 302); assert.equal(a.me.user.role, "admin"); assert.equal(a.me.enabled, true)
    assert.match(a.cb.headers.get("set-cookie")!, /HttpOnly/i); assert.match(a.cb.headers.get("set-cookie")!, /SameSite=Lax/i)
    const b = await r.login({ email: "jae@budy.bot", name: "Jae" }); assert.equal(b.me.user.role, "viewer")
    // wrong state, wrong workspace, unverified email
    const l = await r.app.request("/api/auth/login"); const st = new URL(l.headers.get("location")!).searchParams.get("state")!
    assert.match((await r.app.request(`/api/auth/callback?code=x&state=${st}`, { headers: { cookie: "oauth_state=other" } })).headers.get("location")!, /login_error=login%20state%20mismatch/)
    const c = await r.login({ email: "eve@evil.com", team: "T_OTHER" }); assert.equal(c.sid, undefined); assert.match(c.cb.headers.get("location")!, /not%20allowed/)
    const d = await r.login({ email: "unv@budy.bot", team: "T1", verified: false }); assert.equal(d.sid, undefined)
    // logout
    assert.equal((await r.call(a, "GET", "/api/tower/state")).status, 200)
    await r.app.request("/api/auth/logout", { method: "POST", headers: { cookie: a.cookie } })
    assert.equal((await r.call(a, "GET", "/api/tower/state")).status, 401)
    // expiry
    r.advance(13 * 3_600_000); assert.equal((await r.call(b, "GET", "/api/tower/state")).status, 401)
    // audit recorded logins
    assert.ok(r.auth.auditList().some((x) => x.action === "login" && x.actor === "will@budy.bot"))
})

test("roles: viewer reads, agent works the queue, admin configures; CSRF is required on writes; demotion applies immediately; last admin is protected", async () => {
    const r = await rig(); await r.tower.connectPipedrive({ demo: true })
    const admin = await r.login(), viewer = await r.login({ email: "v@budy.bot", name: "V" })
    assert.equal((await r.call(undefined, "GET", "/api/tower/state")).status, 401)
    assert.equal((await r.call(viewer, "GET", "/api/tower/state")).status, 200)
    assert.equal((await r.call(viewer, "POST", "/api/tower/requests/action", { key: "archive", ids: ["1"] })).status, 403)
    assert.equal((await r.call(viewer, "POST", "/api/tower/slack/rules", { rules: [] })).status, 403)
    // CSRF: valid session but no/incorrect token
    assert.equal((await r.call({ cookie: admin.cookie, csrf: "wrong" }, "POST", "/api/tower/slack/rules", { rules: [] })).status, 403)
    assert.equal((await r.app.request("/api/tower/slack/rules", { method: "POST", headers: { host: "app.example.com", cookie: admin.cookie, "content-type": "application/json" }, body: "{}" })).status, 403)
    assert.equal((await r.call(admin, "POST", "/api/tower/slack/rules", { rules: [] })).status, 200)
    // promote viewer to agent: can act on requests (the route may answer 400 for bad input, but not 403)
    const users = ((await (await r.call(admin, "GET", "/api/tower/users")).json()) as any).users as { id: number; email: string }[]
    const vid = users.find((u) => u.email === "v@budy.bot")!.id, aid = users.find((u) => u.email === "will@budy.bot")!.id
    assert.equal((await r.call(admin, "POST", "/api/tower/users/role", { id: vid, role: "agent" })).status, 200)
    assert.notEqual((await r.call(viewer, "POST", "/api/tower/requests/action", { key: "archive", ids: [] })).status, 403)
    assert.equal((await r.call(viewer, "POST", "/api/tower/slack/rules", { rules: [] })).status, 403)   // agents still can't configure
    assert.equal((await r.call(viewer, "GET", "/api/tower/users")).status, 403)
    // demote back; applies on the very next request (role is read per request, not baked into the cookie)
    assert.equal((await r.call(admin, "POST", "/api/tower/users/role", { id: vid, role: "viewer" })).status, 200)
    assert.equal((await r.call(viewer, "POST", "/api/tower/requests/action", { key: "archive", ids: ["1"] })).status, 403)
    // last admin cannot be demoted; invalid role rejected
    const last = await r.call(admin, "POST", "/api/tower/users/role", { id: aid, role: "viewer" }); assert.equal(last.status, 409)
    assert.equal((await r.call(admin, "POST", "/api/tower/users/role", { id: aid, role: "root" })).status, 400)
    assert.equal(r.auth.users().filter((u) => u.role === "admin").length, 1)
})

test("authorization matrix: every route is either public-by-design or gated, and each role gets exactly what the policy says", async () => {
    const r = await rig()
    const routes = (r.app.routes as { method: string; path: string }[]).filter((x) => x.method !== "ALL" && x.method !== "OPTIONS")
    const unique = [...new Map(routes.map((x) => [x.method + " " + x.path, x])).values()]
    const gated = unique.filter((x) => x.path.startsWith("/api/tower/")), rest = unique.filter((x) => !x.path.startsWith("/api/tower/"))
    // anything outside the tower must be explicitly public (signature/basic-auth/own proof) — a new unlisted route fails here
    const stray = rest.filter((x) => !PUBLIC_ROUTES.some(([m, re]) => m === x.method && re.test(x.path)))
    assert.deepEqual(stray.map((x) => x.method + " " + x.path), [], "routes outside /api/tower must be listed in PUBLIC_ROUTES (server/auth.ts)")
    assert.ok(gated.length > 50, "expected the full tower route set, got " + gated.length)
    // Probe app: the real guard + the real route paths, with a no-op handler, so no handler side effects run.
    const probe = new Hono(); probe.use("/api/tower/*", r.auth.guard("/api/tower"))
    for (const x of gated) probe.on(x.method, x.path, (c) => c.text("ran"))
    const sessions: Record<Role, { cookie: string; csrf: string }> = {} as never
    const admin = await r.login(); sessions.admin = admin
    const users = r.auth.users()
    for (const role of ["agent", "viewer"] as const) { const s = await r.login({ email: role + "@budy.bot", name: role }); sessions[role] = s; r.auth.setRole({ id: 0, email: "test", name: "t", role: "admin" }, r.auth.users().find((u) => u.email === role + "@budy.bot")!.id, role) }
    assert.equal(users.length, 1)
    const RANK = { viewer: 1, agent: 2, admin: 3 }
    let denied = 0, allowed = 0
    for (const x of gated) {
        const rel = x.path.replace("/api/tower", "").replace(/:[A-Za-z]+/g, "abc"), path = x.path.replace(/:[A-Za-z]+/g, "abc"), need = minRole(x.method, rel)
        const none = await probe.request(path, { method: x.method }); assert.equal(none.status, 401, `${x.method} ${x.path} unauthenticated`)
        for (const role of ["viewer", "agent", "admin"] as const) {
            const s = sessions[role], res = await probe.request(path, { method: x.method, headers: { cookie: s.cookie, "x-csrf-token": s.csrf, "content-type": "application/json" }, body: x.method === "POST" ? "{}" : undefined })
            if (RANK[role] >= RANK[need]) { assert.equal(res.status, 200, `${role} should reach ${x.method} ${x.path}`); allowed++ } else { assert.equal(res.status, 403, `${role} must be refused ${x.method} ${x.path}`); denied++ }
        }
        if (x.method === "POST") assert.equal((await probe.request(path, { method: "POST", headers: { cookie: admin.cookie, "content-type": "application/json" }, body: "{}" })).status, 403, `${x.path} must demand a CSRF token`)
    }
    assert.ok(denied > 50 && allowed > 50, `denied=${denied} allowed=${allowed}`)
    // spot-check the policy table itself so a typo in a regex can't silently widen access
    const want: [string, string, Role][] = [["GET", "/state", "viewer"], ["GET", "/requests", "viewer"], ["POST", "/requests/action", "agent"], ["POST", "/slack/resend", "agent"], ["POST", "/slack/rules", "admin"], ["POST", "/pipedrive/connect", "admin"], ["POST", "/slack/connect", "admin"], ["GET", "/validation/export", "admin"], ["GET", "/validation/calls", "admin"], ["POST", "/validation/run", "admin"], ["POST", "/validation/sweep", "admin"], ["GET", "/audit", "admin"], ["GET", "/users", "admin"], ["POST", "/users/role", "admin"], ["POST", "/automation/settings", "admin"], ["POST", "/jobs/discard", "admin"], ["GET", "/slack/channels", "agent"], ["GET", "/nope", "admin"]]
    for (const [m, p, role] of want) assert.equal(minRole(m, p), role, `${m} ${p}`)
})

test("audit log records writes with the actor, redacted bodies and before/after config; denials are logged; secrets never appear", async () => {
    const r = await rig(); const admin = await r.login(), viewer = await r.login({ email: "v@budy.bot", name: "V" })
    await r.call(admin, "POST", "/api/tower/slack/rules", { rules: [{ id: "x", name: "R", enabled: false, events: ["new"], tracks: [], verifiedOnly: false, channel: "C1", channelName: "c", templateId: "auto" }] })
    await r.call(admin, "POST", "/api/tower/pipedrive/connect", { companyDomain: "acme", apiToken: "super-secret-token-123" })   // fails (fake rejects), but the attempt is audited
    await r.call(viewer, "POST", "/api/tower/slack/rules", { rules: [] })
    const log = r.auth.auditList(50), s = JSON.stringify(log)
    const rules = log.find((x) => x.action === "POST /slack/rules" && x.actor === "will@budy.bot")!; assert.equal(rules.status, 200)
    assert.deepEqual((rules.detail as any).before.rules, []); assert.equal((rules.detail as any).after.rules[0].id, "x")
    assert.ok(log.some((x) => x.action === "POST /pipedrive/connect"))
    assert.ok(log.some((x) => x.action.startsWith("denied POST /slack/rules") && x.actor === "v@budy.bot" && x.status === 403))
    assert.ok(!s.includes("super-secret-token-123")); assert.match(s, /\[redacted\]/)
    assert.deepEqual(redactDeep({ a: { botToken: "x", note: "see xoxb-123-abc" } }), { a: { botToken: "[redacted]", note: "see [redacted]" } })
    // only admins read the audit log
    assert.equal((await r.call(viewer, "GET", "/api/tower/audit")).status, 403); assert.equal((await r.call(admin, "GET", "/api/tower/audit")).status, 200)
})

test("AUTH=off is refused in production; env defaults: on in production, off in dev; production needs Slack login config", () => {
    const db = new Db(":memory:")
    assert.throws(() => new Auth({ db, mode: "off", production: true }), /not allowed/)
    assert.equal(authFromEnv({}, db).mode, "off")
    assert.throws(() => authFromEnv({ NODE_ENV: "production" }, db), /Sign in with Slack is not configured/)
    assert.throws(() => authFromEnv({ NODE_ENV: "production", AUTH: "off" }, db), /not allowed/)
    const a = authFromEnv({ NODE_ENV: "production", SLACK_CLIENT_ID: "a", SLACK_CLIENT_SECRET: "b", SLACK_REDIRECT_URI: "https://x/cb", SLACK_TEAM_ID: "T1", ADMIN_EMAILS: "boss@x.com" }, db)
    assert.equal(a.mode, "on"); assert.equal(a.loginConfigured, true)
})

test("dev mode (AUTH=off) acts as a local admin but the tower stays loopback-only", async () => {
    const db = new Db(":memory:"), tower = new Tower({ store: new MemoryStore(), db }), auth = new Auth({ db, mode: "off", snapshot: () => tower.configSnapshot() })
    const app = createApp({ sms: fakeSms(new Outbox()), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), store: new MemoryStore(), tower, auth, secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false })
    assert.equal((await app.request("/api/tower/state", { headers: { host: "localhost:8873" } })).status, 200)
    assert.equal((await app.request("/api/tower/state", { headers: { host: "tower.example.com" } })).status, 403)
    const me = (await (await app.request("/api/auth/me")).json()) as any; assert.equal(me.enabled, false); assert.equal(me.user.role, "admin")
    assert.equal((await app.request("/api/tower/slack/rules", { method: "POST", headers: { host: "localhost:8873", "content-type": "application/json" }, body: '{"rules":[]}' })).status, 200)   // no CSRF header needed in dev
    assert.ok(auth.auditList().some((x) => x.actor === "dev@localhost"))
})

test("Slack install: admin starts, signed state is bound to that admin, token is stored sealed and never audited in clear", async () => {
    const r = await rig(); const admin = await r.login(), viewer = await r.login({ email: "v@budy.bot", name: "V" })
    assert.equal((await r.call(viewer, "GET", "/api/tower/slack/oauth/start")).status, 403)
    const start = (await (await r.call(admin, "GET", "/api/tower/slack/oauth/start")).json()) as { url: string }, u = new URL(start.url)
    assert.equal(u.origin + u.pathname, "https://slack.com/oauth/v2/authorize"); assert.equal(u.searchParams.get("client_id"), "cid"); assert.match(u.searchParams.get("scope")!, /chat:write/)
    const state = u.searchParams.get("state")!
    // a viewer cannot complete an admin's install, and a forged state fails
    assert.match((await r.app.request(`/api/slack/oauth/callback?code=c&state=${state}`, { headers: { cookie: viewer.cookie } })).headers.get("location")!, /oauth_error=Only%20admins/)
    assert.match((await r.app.request(`/api/slack/oauth/callback?code=c&state=forged`, { headers: { cookie: admin.cookie } })).headers.get("location")!, /oauth_error=Connection%20state/)
    assert.equal(r.tower.slack, undefined)
    const ok = await r.app.request(`/api/slack/oauth/callback?code=c&state=${state}`, { headers: { cookie: admin.cookie } })
    assert.match(ok.headers.get("location")!, /connected=slack/); assert.ok(r.tower.slack); assert.equal(r.tower.s.slack?.botToken, "xoxb-installed-token")
    const stored = r.db.kvGet<string>("tower.creds")!; assert.match(stored, /^enc:v1:/); assert.ok(!stored.includes("xoxb-installed-token"))
    assert.ok(!JSON.stringify(r.auth.auditList()).includes("xoxb-installed-token"))
    assert.ok(r.auth.auditList().some((x) => x.action === "slack.install"))
    // an expired state is refused
    assert.equal(verifyState("k", signState("k", "slack", 1, 0), "slack", 1, 11 * 60_000), false)
    assert.equal(verifyState("k", signState("k", "slack", 1, 0), "pipedrive", 1, 1000), false)
    assert.equal(verifyState("k", signState("k", "slack", 1, 0), "slack", 2, 1000), false)
})

test("Pipedrive OAuth: install connects with a bearer token, stores tokens sealed, refreshes before expiry and once after a 401", async () => {
    const r = await rig(); const admin = await r.login()
    const start = (await (await r.call(admin, "GET", "/api/tower/pipedrive/oauth/start")).json()) as { url: string }; const u = new URL(start.url)
    assert.equal(u.origin + u.pathname, "https://oauth.pipedrive.com/oauth/authorize")
    const res = await r.app.request(`/api/pipedrive/oauth/callback?code=abc&state=${u.searchParams.get("state")}`, { headers: { cookie: admin.cookie } })
    assert.match(res.headers.get("location")!, /connected=pipedrive/); assert.equal(r.tower.pd?.creds.companyDomain, "acme"); assert.ok(r.tower.pd?.creds.oauth)
    const stored = r.db.kvGet<string>("tower.creds")!; assert.match(stored, /^enc:v1:/); assert.ok(!stored.includes("pd-refresh-secret"))
    assert.equal(r.tower.pdView().oauth, true)

    // client behaviour with a scripted upstream
    const calls: { auth?: string | null; token?: string | null; url: string }[] = []; let denyOnce = true, refreshes = 0
    const upstream = (async (url: any, init: any) => { const h = new Headers(init?.headers); calls.push({ auth: h.get("authorization"), token: h.get("x-api-token"), url: String(url) }); if (calls.length === 2 && denyOnce) { denyOnce = false; return json({ success: false, error: "unauthorized" }, 401) } return json({ success: true, data: { id: 1, name: "n", email: "e" } }) }) as typeof fetch
    const c = new PipedriveClient({ companyDomain: "acme", apiToken: "", oauth: { accessToken: "a1", refreshToken: "r1", expiresAt: Date.now() + 3_600_000, apiDomain: "https://acme.pipedrive.com" } }, upstream)
    let persisted: string | undefined
    c.refresher = async (rt) => { refreshes++; return { accessToken: "a" + (refreshes + 1), refreshToken: "r" + (refreshes + 1) + "<" + rt, expiresAt: Date.now() + 3_600_000, apiDomain: "https://acme.pipedrive.com" } }; c.onTokens = (o) => { persisted = o.accessToken }
    await c.call("GET", "/api/v1/users/me"); assert.equal(calls[0]!.auth, "Bearer a1"); assert.equal(calls[0]!.token, null)
    await c.call("GET", "/api/v1/users/me"); assert.equal(refreshes, 1, "401 triggers exactly one refresh and one retry"); assert.equal(calls[2]!.auth, "Bearer a2"); assert.equal(persisted, "a2")
    c.creds.oauth!.expiresAt = Date.now() + 10_000   // within the 60s skew: refresh before sending
    await c.call("GET", "/api/v1/users/me"); assert.equal(refreshes, 2); assert.equal(calls.at(-1)!.auth, "Bearer a3")
    // concurrent calls share one refresh
    c.creds.oauth!.expiresAt = 0; await Promise.all([c.call("GET", "/api/v1/users/me"), c.call("GET", "/api/v1/users/me")]); assert.equal(refreshes, 3)
    // refresh request shape: basic auth + grant_type
    let seen: { auth: string | null; body: string } | undefined
    await pipedriveRefresh(APP, "rt-1", (async (_u: any, init: any) => { seen = { auth: new Headers(init.headers).get("authorization"), body: String(init.body) }; return json({ access_token: "x", refresh_token: "y", expires_in: 60, api_domain: "https://z.pipedrive.com" }) }) as typeof fetch)
    assert.equal(seen!.auth, "Basic " + Buffer.from("cid:csecret").toString("base64")); assert.match(seen!.body, /grant_type=refresh_token/); assert.match(seen!.body, /refresh_token=rt-1/)
    await assert.rejects(pipedriveRefresh(APP, "bad", (async () => json({ error: "invalid_grant" }, 400)) as typeof fetch), /invalid_grant/)
})

test("Slack HTTP interactivity: valid signature runs the action once, retries are ignored, bad/stale/missing signatures are rejected", async () => {
    const r = await rig(); const SECRET = "slack-signing-secret"
    await r.tower.connectPipedrive({ demo: true }); await r.tower.connectSlack({ demo: true, signingSecret: SECRET })
    const ts = () => String(Math.floor(r.now() / 1000))
    const payload = (trigger: string) => "payload=" + encodeURIComponent(JSON.stringify({ type: "block_actions", trigger_id: trigger, user: { id: "U_WILL" }, channel: { id: "C01LEADS" }, message: { ts: "1.1" }, actions: [{ action_id: "tower_ack", value: JSON.stringify({ lead: "nope" }), action_ts: "1" }] }))
    const post = (body: string, headers: Record<string, string>) => r.app.request("/api/slack/interactivity", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...headers }, body })
    const body = payload("t1"), t = ts(), sig = slackSignature(SECRET, t, body), before = r.tower.clicks
    assert.equal((await post(body, { "x-slack-request-timestamp": t, "x-slack-signature": sig })).status, 200); assert.equal(r.tower.clicks, before + 1)
    assert.equal((await post(body, { "x-slack-request-timestamp": t, "x-slack-signature": sig })).status, 200); assert.equal(r.tower.clicks, before + 1, "retry with the same trigger_id is ignored")
    const b2 = payload("t2")
    assert.equal((await post(b2, { "x-slack-request-timestamp": t, "x-slack-signature": slackSignature("wrong", t, b2) })).status, 401)
    assert.equal((await post(b2, { "x-slack-request-timestamp": t })).status, 401)
    const old = String(Math.floor(r.now() / 1000) - 400); assert.equal((await post(b2, { "x-slack-request-timestamp": old, "x-slack-signature": slackSignature(SECRET, old, b2) })).status, 401)
    assert.equal((await post(b2 + "x", { "x-slack-request-timestamp": t, "x-slack-signature": slackSignature(SECRET, t, b2) })).status, 401, "body tampering")
    assert.equal(r.tower.clicks, before + 1)
    assert.deepEqual([verifySlackSignature(undefined, t, sig, body).ok, verifySlackSignature(SECRET, "abc", sig, body, r.now()).ok, verifySlackSignature(SECRET, t, sig, body, r.now()).ok], [false, false, true])
})
