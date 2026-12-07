import assert from "node:assert/strict"
import { test } from "node:test"
import { Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { createApp } from "../server/app.ts"
import { Health } from "../server/health.ts"
import { createLogger, redact } from "../server/log.ts"
import { Metrics } from "../server/metrics.ts"
import { Tower } from "../server/tower/service.ts"
import { SlackError } from "../server/tower/slack.ts"
import { Runtime } from "../server/worker.ts"

async function rig() {
    const tower = new Tower({ store: new MemoryStore() }); await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true })
    const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    let clock = Date.now(); tower.now = () => clock
    const sent: string[] = []; const health = new Health(tower, tower.db, () => clock, async (a) => { sent.push(a.key) })
    const runtime = new Runtime({ db: tower.db, store: new MemoryStore(), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), tower, now: () => clock })
    return { tower, health, runtime, sent, advance: (ms: number) => { clock += ms }, slack: tower.slackDemo! }
}
const keys = (h: Health) => h.open().map((a) => a.key).sort()

test("structured logs are JSON lines with secrets redacted; metrics render Prometheus text", () => {
    const lines: string[] = []; const log = createLogger({ level: "info", sink: (l) => lines.push(l) })
    log.debug("hidden"); log.info("hello", { apiToken: "abc", nested: { password: "p", ok: 1 } }); log.error("boom", new Error("bad"))
    assert.equal(lines.length, 2); const a = JSON.parse(lines[0]!); assert.equal(a.msg, "hello"); assert.equal(a.apiToken, "[redacted]"); assert.equal(a.nested.password, "[redacted]"); assert.equal(a.nested.ok, 1); assert.equal(JSON.parse(lines[1]!).err, "bad")
    assert.deepEqual(redact({ Authorization: "x", list: [{ botToken: "y" }] }), { Authorization: "[redacted]", list: [{ botToken: "[redacted]" }] })
    const m = new Metrics(); m.inc("a_total", { k: "v" }); m.inc("a_total", { k: "v" }, 2); assert.equal(m.render({ g: 5 }), 'a_total{k="v"} 3\ng 5\n')
})

test("a healthy system raises nothing", async () => {
    const { health } = await rig(); await health.tick({ force: true }); assert.deepEqual(keys(health), [])
})

test("each failure mode raises exactly one alert and one notification; the cool-down suppresses repeats; fixing it resolves the alert", async () => {
    const { tower, health, sent, advance } = await rig()
    // revoked Slack token
    const auth = tower.slack!.authTest.bind(tower.slack!); tower.slack!.authTest = (async () => { throw new SlackError("auth.test", "token_revoked") }) as typeof auth
    await health.tick({ force: true }); assert.deepEqual(keys(health), ["slack.token"]); assert.deepEqual(sent, ["slack.token"])
    advance(61_000); await health.tick({ force: true }); assert.deepEqual(sent, ["slack.token"], "no second notification within the cool-down"); assert.equal(health.open()[0]!.count, 2)
    advance(7 * 3_600_000); await health.tick({ force: true }); assert.deepEqual(sent, ["slack.token", "slack.token"], "re-notified after 6h")
    tower.slack!.authTest = auth; advance(61_000); await health.tick({ force: true }); assert.deepEqual(keys(health), []); assert.equal(health.list("resolved").length, 1)
    // missing scope
    sent.length = 0; const lk = tower.slack!.lookupByEmail.bind(tower.slack!); tower.slack!.lookupByEmail = (async () => { throw new SlackError("users.lookupByEmail", "missing_scope") }) as typeof lk
    advance(61_000); await health.tick({ force: true }); assert.deepEqual(keys(health), ["slack.scope.email"]); assert.deepEqual(sent, ["slack.scope.email"]); tower.slack!.lookupByEmail = lk
    // archived channel
    advance(61_000); (tower.slackDemo!.channels.find((c) => c.id === tower.s.rules[0]!.channel)! as Record<string, unknown>).is_archived = true
    await health.tick({ force: true }); assert.ok(keys(health).some((k) => k.startsWith("channel.")))
})

test("Pipedrive token rejected is critical; a Pipedrive webhook subscription that disappeared is critical", async () => {
    const { tower, health, advance } = await rig()
    const inner = (tower.pd as any).fetchImpl as typeof fetch
    ;(tower.pd as any).fetchImpl = (async (u: string, i: RequestInit) => (String(u).includes("/users/me") ? new Response(JSON.stringify({ success: false, error: "unauthorized" }), { status: 401 }) : inner(u, i))) as typeof fetch
    await health.tick({ force: true }); const a = health.open().find((x) => x.key === "pd.token")!; assert.equal(a.severity, "critical"); assert.match(a.message, /rejected the token/)
    ;(tower.pd as any).fetchImpl = inner; advance(61_000)
    ;(tower as any).pdDemo = undefined; const w = tower.automation.a.events.webhook; w.enabled = true; w.ids = [41, 42]
    advance(61_000); await health.tick({ force: true }); assert.match(health.open().find((x) => x.key === "webhook.subs")!.message, /41, 42/)
    assert.ok(!health.open().some((x) => x.key === "pd.token"), "token alert resolved once the token works again")
})

test("outbox dead letters and lag, a stalled scheduler and offline buttons are detected", async () => {
    const { tower, health, advance } = await rig()
    const j = tower.queue.enqueue("ghost", "g1", {}).job; tower.queue.fail(j.id, new Error("x")); for (let i = 0; i < 9; i++) tower.queue.fail(j.id, new Error("x"))
    await health.tick({ force: true }); assert.ok(keys(health).includes("outbox.dead"))
    tower.queue.enqueue("ghost", "old", {}, 0); advance(16 * 60_000); await health.tick({ force: true }); assert.ok(keys(health).includes("outbox.lag"))
    assert.ok(keys(health).includes("scheduler.heartbeat") === false, "this very tick wrote a heartbeat")
    advance(4 * 60_000); const stale = await health.runChecks({ probes: false }); assert.equal(stale.find((c) => c.key === "scheduler.heartbeat")!.ok, false)
    tower.s.slack = { botToken: "x", appToken: "xapp-1", demo: false }; (tower as any).slackDemo = undefined; tower.socketStatus = "reconnecting"
    assert.equal((await health.runChecks({ probes: false })).find((c) => c.key === "socket")!.ok, false)
})

test("endpoints: healthz, readyz (503 when the scheduler stalls), metrics (loopback or bearer token), tower health + dead-letter actions", async () => {
    const { tower, health, runtime, advance } = await rig(); await health.tick({ force: true })
    const app = createApp({ sms: fakeSms(new Outbox()), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), store: new MemoryStore(), tower, runtime, secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false })
    const get = (p: string, h: Record<string, string> = {}) => app.request(p, { headers: { host: "localhost:8873", ...h } })
    assert.equal((await get("/api/healthz")).status, 200); assert.equal((await get("/api/readyz")).status, 200)
    advance(4 * 60_000); const r = await get("/api/readyz"); assert.equal(r.status, 503); assert.equal(((await r.json()) as any).reason, "scheduler stalled")
    const m = await get("/api/metrics"); assert.equal(m.status, 200); assert.match(await m.text(), /jobs_pending \d+/)
    assert.equal((await get("/api/metrics", { host: "tower.example.com" })).status, 403)
    process.env.METRICS_TOKEN = "tok"; try { assert.equal((await get("/api/metrics", { host: "x.example.com", authorization: "Bearer tok" })).status, 200); assert.equal((await get("/api/metrics")).status, 403) } finally { delete process.env.METRICS_TOKEN }
    const j = tower.queue.enqueue("ghost", "d1", {}).job; tower.queue.fail(j.id, new Error("x"), ); for (let i = 0; i < 9; i++) tower.queue.fail(j.id, new Error("x"))
    const h = (await (await get("/api/tower/health")).json()) as any; assert.equal(h.dead.length, 1)
    const post = (p: string, b: unknown) => app.request(p, { method: "POST", headers: { host: "localhost:8873", "content-type": "application/json" }, body: JSON.stringify(b) })
    assert.equal((await post("/api/tower/jobs/discard", { id: j.id })).status, 200); assert.equal(tower.queue.stats().dead, 0)
})
