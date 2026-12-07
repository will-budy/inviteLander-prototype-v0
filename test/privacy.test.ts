import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryStore } from "../server/adapters/store.ts"
import { Auth } from "../server/auth.ts"
import { createApp } from "../server/app.ts"
import { Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { Tower } from "../server/tower/service.ts"
import { hashOf } from "../server/privacy.ts"

async function rig() {
    const store = new MemoryStore(); const tower = new Tower({ store }); let clock = Date.now(); tower.now = () => clock
    await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true }); const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    for (const r of await store.list()) { tower.lifecycle.ensure(r); await tower.onRequest(r, r.crm, "new"); tower.logEvent(r.crm!.id, "note.test") }
    return { tower, store, advance: (ms: number) => { clock += ms } }
}
const ada = { email: "ada@analytical.co" }

test("erase: a dry run lists everything; a real run removes Pipedrive, Slack, and local copies, and the audit entry holds no address", async () => {
    const { tower, store } = await rig(); const slackBefore = tower.slackDemo!.messages.length, leadsBefore = (await tower.requests(true)).rows.length
    const dry = await tower.privacy.erase(ada); assert.equal(dry.dryRun, true); assert.equal(dry.plan.requests.length, 1); assert.equal(dry.plan.leadIds.length, 1); assert.equal(dry.plan.personIds.length, 1); assert.ok(dry.plan.slack.length >= 1); assert.ok(dry.plan.events >= 1)
    assert.equal((await store.list()).length, 4, "dry run changes nothing"); assert.equal(tower.slackDemo!.messages.length, slackBefore)
    const out = await tower.privacy.erase(ada, { dryRun: false, actor: "will@budy.bot" }); assert.equal(out.dryRun, false); if (out.dryRun) return
    assert.equal(out.complete, true, JSON.stringify(out.errors)); assert.equal(out.done.leads, 1)
    assert.equal((await store.list()).some((r) => r.email === ada.email), false); assert.equal((await tower.requests(true)).rows.length, leadsBefore - 1)
    assert.equal(tower.slackDemo!.messages.length, slackBefore - dry.plan.slack.length, "our Slack messages about her are deleted")
    const id = dry.plan.leadIds[0]!; assert.equal(tower.db.get("SELECT 1 AS x FROM lead_events WHERE lead_id = ?", id), undefined); assert.equal(tower.db.get("SELECT 1 AS x FROM lifecycle WHERE lead_id = ?", id), undefined); assert.equal(tower.s.deliveries.some((d) => d.leadId === id), false)
    assert.equal(tower.db.get("SELECT 1 AS x FROM deliveries WHERE lead_id = ?", id), undefined)
    const audit = tower.db.get<{ target: string; detail: string }>("SELECT target, detail FROM audit_log WHERE action = 'privacy.erase'")!; assert.equal(audit.target, "pii:" + hashOf(ada)); assert.ok(!JSON.stringify(audit).includes("ada@"))
    const again = await tower.privacy.erase(ada); assert.equal(again.plan.requests.length + again.plan.leadIds.length, 0, "nothing left to erase")
    assert.equal((await tower.privacy.erase({ phone: "(415) 555-0123" }, { dryRun: false })).dryRun, false)   // by phone works too
    await assert.rejects(tower.privacy.erase({}), /email address or a phone/)
})

test("erase reports what it could not remove (Slack message already gone is fine; Pipedrive down is reported and local copies still go)", async () => {
    const { tower, store } = await rig(); tower.slackDemo!.messages.length = 0   // someone already deleted the messages
    const ok = await tower.privacy.erase({ email: "grace@navy.dev" }, { dryRun: false }); if (ok.dryRun) return; assert.equal(ok.complete, true)
    const { tower: t2, store: s2 } = await rig(); t2.pd!.call = (async () => { throw Object.assign(new Error("boom"), { status: 503 }) }) as never
    const bad = await t2.privacy.erase({ email: "grace@navy.dev" }, { dryRun: false }); if (bad.dryRun) return
    assert.equal(bad.complete, false); assert.match(bad.errors.join("|"), /pipedrive/); assert.equal((await s2.list()).some((r) => r.answers && (r.answers as any).workEmail === "grace@navy.dev"), false)
    void store
})

test("retention purge trims only our old copies, supports a dry run, and runs at most daily from the scheduler", async () => {
    const { tower, store, advance } = await rig(); advance(40 * 86_400_000)
    const fresh = { ...(await store.list())[0]!, key: "+19995550000", id: "fresh", updatedAt: new Date(tower.now()).toISOString(), crm: undefined }; await store.put(fresh as never)
    const dry = await tower.privacy.purge(30, { dryRun: true }); assert.equal(dry.counts.requests, 4); assert.equal((await store.list()).length, 5)
    const real = await tower.privacy.purge(30); assert.equal(real.dryRun, false); assert.deepEqual((await store.list()).map((r) => r.id), ["fresh"]); assert.equal(tower.s.deliveries.length, 0)
    assert.equal(tower.db.get("SELECT 1 AS x FROM lead_events"), undefined)
    assert.equal((await tower.requests()).rows.length, 4, "the CRM keeps its records")
    // scheduler gate
    tower.automation.applySettings({ privacy: { retentionDays: 30 } }); await tower.privacy.tick(); const first = tower.db.kvGet<number>("privacy.lastPurge"); assert.ok(first); advance(60_000); await tower.privacy.tick(); assert.equal(tower.db.kvGet<number>("privacy.lastPurge"), first)
    advance(86_400_000); await tower.privacy.tick(); assert.ok(tower.db.kvGet<number>("privacy.lastPurge")! > first!)
})

test("erase endpoint: admin only, needs the literal confirmation, and the request audit entry keeps only a hash of the address", async () => {
    const { tower } = await rig(); const auth = new Auth({ db: tower.db, mode: "off", snapshot: () => tower.configSnapshot() })
    const app = createApp({ sms: fakeSms(new Outbox()), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), store: new MemoryStore(), tower, auth, secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false })
    const post = (b: unknown) => app.request("/api/tower/privacy/erase", { method: "POST", headers: { host: "localhost:8873", "content-type": "application/json" }, body: JSON.stringify(b) })
    assert.equal((await post({ email: "grace@navy.dev", dryRun: false })).status, 400)
    const dry = (await (await post({ email: "grace@navy.dev" })).json()) as any; assert.equal(dry.dryRun, true)
    assert.equal((await post({ email: "grace@navy.dev", dryRun: false, confirm: "ERASE" })).status, 200)
    const log = JSON.stringify(auth.auditList()); assert.ok(!log.includes("grace@navy.dev")); assert.match(log, /pii:[0-9a-f]{10}/)
})
