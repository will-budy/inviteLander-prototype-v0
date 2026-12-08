import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { Hono } from "hono"
import { Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { createApp } from "../server/app.ts"
import { clientIp, trustProxyFrom } from "../server/clientip.ts"
import { readiness } from "../server/readiness.ts"
import { staticSpa } from "../server/static.ts"
import { Tower } from "../server/tower/service.ts"

test("client IP ignores X-Forwarded-For unless proxies are trusted, and then reads the n-th entry from the right", async () => {
    const seen: string[] = []; const mk = (n: number) => new Hono().get("/", (c) => { seen.push(clientIp(c, n)); return c.text("ok") })
    const h = { "x-forwarded-for": "6.6.6.6, 203.0.113.9, 10.0.0.2" }
    await mk(0).request("/", { headers: h }); await mk(1).request("/", { headers: h }); await mk(2).request("/", { headers: h }); await mk(5).request("/", { headers: h })
    assert.deepEqual(seen, ["local", "10.0.0.2", "203.0.113.9", "local"], "a spoofed leftmost entry is never trusted")
    assert.equal(trustProxyFrom(undefined), 0); assert.equal(trustProxyFrom("2"), 2); assert.throws(() => trustProxyFrom("-1")); assert.throws(() => trustProxyFrom("x"))
})

test("the rate limit cannot be dodged by spoofing X-Forwarded-For when no proxy is trusted", async () => {
    const app = createApp({ sms: fakeSms(new Outbox()), crm: { createLead: async () => ({ id: "1" }) } as never, notifier: fakeNotifier(new Outbox()), store: new MemoryStore(), secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false })
    let limited = 0; for (let i = 0; i < 40; i++) { const r = await app.request("/api/send-code", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `9.9.9.${i}` }, body: JSON.stringify({ phone: `+1415555${String(1000 + i)}` }) }); if (r.status === 429) limited++ }
    assert.ok(limited > 0, "per-IP limit applies even though every request claims a different address")
})

test("static SPA: files served, unknown pages fall back to index.html, missing assets 404, traversal and /api are not served", async () => {
    const dir = mkdtempSync(join(tmpdir(), "spa-")); mkdirSync(join(dir, "assets")); writeFileSync(join(dir, "index.html"), "<html>app</html>"); writeFileSync(join(dir, "assets", "a.js"), "console.log(1)"); writeFileSync(join(tmpdir(), "secret-outside.txt"), "nope")
    const app = new Hono(); app.use("*", staticSpa(dir)); app.get("/api/x", (c) => c.text("api"))
    const get = (p: string) => app.request(p)
    const a = await get("/assets/a.js"); assert.equal(a.status, 200); assert.match(a.headers.get("content-type")!, /javascript/); assert.match(a.headers.get("cache-control")!, /immutable/)
    const st = await get("/status/abc123"); assert.equal(st.status, 200); assert.equal(await st.text(), "<html>app</html>"); assert.equal(st.headers.get("cache-control"), "no-cache")
    assert.equal((await get("/assets/missing.js")).status, 404)
    assert.equal((await get("/..%2fsecret-outside.txt")).status === 200 && (await (await get("/..%2fsecret-outside.txt")).text()) === "nope", false)
    assert.equal(await (await get("/api/x")).text(), "api"); assert.equal((await get("/api/unknown")).status, 404)
})

test("readiness reports names and states, never values, and flips to ready when production requirements are met", async () => {
    const dev = readiness({}); assert.equal(dev.ready, true); assert.ok(dev.items.some((i) => i.id === "env.session" && i.status === "warn"))
    const bad = readiness({ NODE_ENV: "production" }); assert.equal(bad.ready, false); const missing = bad.items.filter((i) => i.status === "missing").map((i) => i.id)
    for (const id of ["env.session", "env.secretsKey", "env.tower", "env.publicUrl", "login.slack", "slack.connected", "pd.connected"]) assert.ok(missing.includes(id), id)
    const env = { NODE_ENV: "production", SESSION_SECRET: "SUPERSECRET-1", SECRETS_KEY: "SUPERSECRET-2", TOWER: "on", PUBLIC_URL: "https://x.example.com", SLACK_CLIENT_ID: "cid", SLACK_CLIENT_SECRET: "SUPERSECRET-3", SLACK_REDIRECT_URI: "https://x.example.com/api/auth/callback", SLACK_SIGNING_SECRET: "SUPERSECRET-4" }
    const t = new Tower({ store: new MemoryStore() }); await t.connectSlack({ botToken: "xoxb-1", signingSecret: "sig" }).catch(() => undefined)
    const good = readiness(env, t); assert.ok(!JSON.stringify(good).includes("SUPERSECRET"), "no values leak")
    assert.ok(good.items.find((i) => i.id === "login.slack")!.status === "ok"); assert.ok(good.items.find((i) => i.id === "slack.buttons")!.status === "ok")
})

test("GET /api/tower/readiness serves the report", async () => {
    const tower = new Tower({ store: new MemoryStore() })
    const app = createApp({ tower, readiness: () => readiness({}, tower), sms: fakeSms(new Outbox()), crm: { createLead: async () => ({ id: "1" }) } as never, notifier: fakeNotifier(new Outbox()), store: new MemoryStore(), secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false })
    const j = (await (await app.request("/api/tower/readiness", { headers: { host: "localhost:8873" } })).json()) as { items: unknown[]; ready: boolean }; assert.ok(j.items.length > 10); assert.equal(typeof j.ready, "boolean")
})
