import assert from "node:assert/strict"
import { test } from "node:test"
import { FAKE_CODE, Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { createApp } from "../server/app.ts"
import { Db } from "../server/db/db.ts"
import { JobQueue, Leader, MAX_ATTEMPTS, PermanentError, RetryableError, Worker, backoffMs, classifyFailure } from "../server/outbox.ts"
import { PipedriveError } from "../server/tower/pipedrive.ts"
import { Tower } from "../server/tower/service.ts"
import { SlackError } from "../server/tower/slack.ts"
import type { Crm, CrmRef } from "../server/types.ts"
import { Runtime } from "../server/worker.ts"

const senior = { firstName: "Sam", lastName: "Lee", email: "sam@acme.org", phone: "", organization: "Acme", metBefore: "event", orgType: ["operator"] }

test("queue: idempotent enqueue, exclusive leases, backoff with Retry-After, dead after the cap or a permanent error, manual requeue", () => {
    let t = 1_000_000; const q = new JobQueue(new Db(":memory:"), () => t, () => 0.5)
    const a = q.enqueue("k", "same", { n: 1 }), b = q.enqueue("k", "same", { n: 2 }); assert.equal(a.created, true); assert.equal(b.created, false); assert.equal(b.job.payload.n, 1)
    assert.equal(q.lease().length, 1); assert.equal(q.lease().length, 0, "a leased job is not handed out twice"); t += 61_000; assert.equal(q.lease().length, 1, "an expired lease is taken over")
    assert.equal(q.fail(a.job.id, new RetryableError("x")), "retry"); const j1 = q.byId(a.job.id)!; assert.equal(j1.attempts, 1); assert.ok(j1.nextAt >= t + 4_000)
    assert.equal(q.lease().length, 0, "not due yet"); t = j1.nextAt; assert.equal(q.lease().length, 1)
    q.fail(a.job.id, new RetryableError("rl", 120_000)); assert.ok(q.byId(a.job.id)!.nextAt >= t + 120_000, "Retry-After is honoured")
    assert.ok(backoffMs(3, () => 0.5) > backoffMs(1, () => 0.5)); assert.ok(backoffMs(30, () => 0.5) <= 15 * 60_000)
    const p = q.enqueue("k", "perm", {}).job; assert.equal(q.fail(p.id, new PermanentError("nope")), "dead")
    const m = q.enqueue("k", "many", {}).job; let last = "retry"; for (let i = 0; i < MAX_ATTEMPTS; i++) last = q.fail(m.id, new Error("net")); assert.equal(last, "dead")
    assert.equal(q.stats().dead, 2); q.requeue(m.id); assert.equal(q.byId(m.id)!.status, "pending"); assert.equal(q.byId(m.id)!.attempts, 0)
})

test("failure classification: auth/scope/not-found are permanent; 429, 5xx and network loss are retried", () => {
    for (const code of ["invalid_auth", "missing_scope", "channel_not_found", "not_in_channel", "token_revoked"]) assert.equal(classifyFailure(new SlackError("m", code)).permanent, true, code)
    for (const code of ["ratelimited", "internal_error", "service_unavailable"]) assert.equal(classifyFailure(new SlackError("m", code, 3)).permanent, false, code)
    assert.equal(classifyFailure(new SlackError("m", "ratelimited", 7)).retryAfterMs, 7000)
    assert.equal(classifyFailure(new PipedriveError(403, "GET", "/x", "")).permanent, true); assert.equal(classifyFailure(new PipedriveError(503, "GET", "/x", "")).permanent, false); assert.equal(classifyFailure(new PipedriveError(429, "GET", "/x", "")).permanent, false)
    assert.equal(classifyFailure(new TypeError("fetch failed")).permanent, false)
})

test("leader lease: one holder at a time, takeover after expiry, release", () => {
    let t = 0; const db = new Db(":memory:"), a = new Leader(db, "a", () => t, 1000), b = new Leader(db, "b", () => t, 1000)
    assert.equal(a.acquire(), true); assert.equal(b.acquire(), false); t = 500; assert.equal(a.acquire(), true, "holder renews"); t = 1400; assert.equal(b.acquire(), false); t = 1600; assert.equal(b.acquire(), true, "takes over after the lease lapses")
    assert.equal(a.acquire(), false); b.release(); assert.equal(a.acquire(), true)
})

test("worker: runs handlers, retries failures, dead-letters unknown kinds", async () => {
    let t = 0; const q = new JobQueue(new Db(":memory:"), () => t, () => 0.5); let calls = 0
    const w = new Worker(q, { ok: async () => { calls++ }, flaky: async () => { if (++calls < 3) throw new Error("net") } })
    q.enqueue("ok", "1", {}); q.enqueue("flaky", "2", {}); q.enqueue("ghost", "3", {})
    assert.deepEqual(await w.runOnce(), { ran: 3, done: 1, retry: 1, dead: 1 }); t += 30_000; await w.runOnce(); t += 60_000; await w.runOnce()
    assert.equal(q.stats().pending, 0); assert.equal(q.stats().dead, 1); assert.equal(q.stats().done, 2)
})

async function rig(crmFailures = 0) {
    const tower = new Tower({ store: new MemoryStore() }); await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true })
    tower.s.forwardSubmissions = false   // use the base (flaky) CRM below
    const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    let fails = crmFailures, created = 0
    const base: Crm = { createLead: async () => { if (fails-- > 0) throw new PipedriveError(503, "POST", "/leads", "down"); created++; return { id: `L${created}`, url: "https://x/L" } as CrmRef }, updateLead: async () => { if (fails-- > 0) throw new PipedriveError(503, "PATCH", "/leads", "down") } }
    const store = new MemoryStore(), outbox = new Outbox()
    const runtime = new Runtime({ db: tower.db, store, crm: tower.dynamicCrm(base), notifier: fakeNotifier(outbox), tower, now: () => tower.now() })
    const app = createApp({ sms: fakeSms(outbox), crm: tower.dynamicCrm(base), notifier: fakeNotifier(outbox), store, tower, runtime, secret: "s", allowedOrigins: ["http://localhost:5273"], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false })
    const lead = async (email = "sam@acme.org") => { const res = await app.request("/api/lead", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ questionSet: "senior-living", answers: { ...senior, email } }) }); return { status: res.status, json: (await res.json()) as any } }
    return { tower, runtime, store, lead, slack: tower.slackDemo!, created: () => created }
}

test("CRM outage: the request is accepted and Slack is told; the CRM step is retried by the worker and cleared, with no second Slack post", async () => {
    const { tower, runtime, store, lead, slack, created } = await rig(2)
    const r = await lead(); assert.equal(r.status, 200)
    let saved = (await store.list())[0]!; assert.deepEqual(saved.errors, ["crm"]); assert.equal(saved.crm, undefined)
    const posts = () => slack.messages.filter((m) => !m.dmUser).length; assert.equal(posts(), 1, "the team is told even though the CRM is down")
    assert.equal(runtime.queue.stats().pending, 1)
    tower.now = () => Date.now() + 60_000; assert.equal((await runtime.worker.runOnce()).retry, 1, "second failure: still down")
    tower.now = () => Date.now() + 10 * 60_000; assert.equal((await runtime.worker.runOnce()).done, 1)
    saved = (await store.list())[0]!; assert.deepEqual(saved.errors, []); assert.equal(saved.crm?.id, "L1"); assert.equal(created(), 1); assert.equal(posts(), 1, "notify step was already done: no duplicate")
    assert.equal(runtime.queue.stats().pending, 0)
})

test("Slack transient failure: the delivery is queued and the worker sends it exactly once; permanent failure goes to dead letters for manual retry", async () => {
    const { tower, runtime, lead, slack } = await rig()
    const real = tower.slack!.post.bind(tower.slack!); let fail = 1
    tower.slack!.post = (async (...a: Parameters<typeof real>) => { if (!a[0].startsWith("U") && fail-- > 0) throw new SlackError("chat.postMessage", "internal_error"); return real(...a) }) as typeof real
    await lead(); const d = tower.s.deliveries.find((x) => x.purpose === "channel")!; assert.equal(d.status, "queued"); assert.equal(slack.messages.filter((m) => !m.dmUser).length, 0)
    tower.now = () => Date.now() + 30_000; await runtime.worker.runOnce()
    assert.equal(tower.s.deliveries.find((x) => x.id === d.id)!.status, "sent"); assert.equal(slack.messages.filter((m) => !m.dmUser).length, 1)
    tower.now = () => Date.now() + 3_600_000; await runtime.worker.runOnce(); assert.equal(slack.messages.filter((m) => !m.dmUser).length, 1, "no second post")
    // permanent: a channel that does not exist
    tower.s.rules[0]!.channel = "CNOPE"; await lead("two@acme.org"); const bad = tower.s.deliveries.find((x) => x.purpose === "channel" && x.channel === "CNOPE")!
    assert.equal(bad.status, "failed"); assert.equal(bad.error, "channel_not_found"); assert.equal(runtime.queue.stats().dead, 1, "the sync job is dead-lettered for attention while the delivery shows Retry in the log")
    tower.s.rules[0]!.channel = tower.slackDemo!.channels[0]!.id; bad.channel = tower.slackDemo!.channels[0]!.id; assert.equal((await tower.retryAny(bad.id))!.status, "sent", "manual retry works once fixed")
})

test("crash recovery: a request.sync job that already delivered to Slack does not post again when it re-runs", async () => {
    const { tower, runtime, store, slack } = await rig()
    const r = { id: "r1", key: "email:crash@x.org", verified: false, createdAt: "t", updatedAt: "t1", source: { questionSet: "senior-living" }, answers: { ...senior, email: "crash@x.org" } } as never
    await store.put(r); const { job } = runtime.queue.enqueue("request.sync", "sync:r1:new:t1", { key: "email:crash@x.org", kind: "new", what: "x" })
    await tower.onRequest(r, { id: "L9" }, "new", job.key)            // the process "crashed" after delivering, before completing the job
    const before = slack.messages.length
    assert.equal(await runtime.worker.runJob(job.id), "done"); assert.equal(slack.messages.length, before, "re-run did not post again")
})
