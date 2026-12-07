import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { Db, MIGRATIONS } from "../server/db/db.ts"
import { SqliteStore } from "../server/db/store.ts"
import { loadKey, open, seal } from "../server/secrets.ts"
import { Tower } from "../server/tower/service.ts"
import type { InviteRequest } from "../server/types.ts"

const tmp = () => mkdtempSync(join(tmpdir(), "db-"))
const req = (key: string): InviteRequest => ({ id: crypto.randomUUID(), key, verified: true, createdAt: "2026-12-07T00:00:00Z", updatedAt: "2026-12-07T00:00:00Z", source: { questionSet: "senior-living" }, answers: {} as never })

test("migrations are versioned and idempotent; kv writes only when changed", () => {
    const f = join(tmp(), "a.db"); const a = new Db(f); assert.equal(a.version, MIGRATIONS.length)
    assert.equal(a.kvSet("x", { n: 1 }), true); assert.equal(a.kvSet("x", { n: 1 }), false); assert.equal(a.kvSet("x", { n: 2 }), true); a.close()
    const b = new Db(f); assert.equal(b.version, MIGRATIONS.length); assert.deepEqual(b.kvGet("x"), { n: 2 }); b.close()
})

test("SqliteStore persists, upserts by key, and imports the old requests.json exactly once", async () => {
    const dir = tmp(), legacy = join(dir, "requests.json"); writeFileSync(legacy, JSON.stringify([{ id: "1", phone: "+14155550123", createdAt: "x", updatedAt: "2026-01-01", source: { questionSet: "qualifier" }, answers: {} }]))
    const db = new Db(join(dir, "a.db")); const s = new SqliteStore(db, legacy)
    assert.equal((await s.get("+14155550123"))!.verified, true, "legacy rows without key/verified are carried forward")
    await s.put({ ...req("k1"), id: "A" }); await s.put({ ...req("k1"), id: "B" }); assert.equal((await s.list()).length, 2); assert.equal((await s.get("k1"))!.id, "B")
    await s.delete("k1"); assert.equal(await s.get("k1"), undefined)
    new SqliteStore(db, legacy); assert.equal((await s.list()).length, 1, "no second import")
})

test("secrets: AES-GCM round trip, tamper and wrong-key detection, legacy plaintext passes through", () => {
    const k = loadKey({ SESSION_SECRET: "x".repeat(32) }), sealed = seal("xoxb-secret", k)
    assert.ok(sealed.startsWith("enc:v1:") && !sealed.includes("xoxb")); assert.equal(open(sealed, k), "xoxb-secret"); assert.equal(open("plain", k), "plain")
    assert.throws(() => open(sealed, loadKey({ SESSION_SECRET: "y".repeat(32) }))); assert.throws(() => open(sealed.slice(0, -4) + "AAAA", k))
    assert.throws(() => loadKey({ NODE_ENV: "production" }), /required/); assert.throws(() => loadKey({ NODE_ENV: "production", SESSION_SECRET: "s" }), /SECRETS_KEY is required/); assert.throws(() => loadKey({ SECRETS_KEY: "AAAA" }), /32 bytes/)
})

test("tower state survives a restart: rules, deliveries, reminders, claims, poll cursor; credentials only with 'remember' and sealed", async () => {
    const dir = tmp(), key = loadKey({ SESSION_SECRET: "k".repeat(32) }); const db = new Db(join(dir, "t.db")), store = new SqliteStore(db)
    const mk = (d = db) => new Tower({ store, db: d, key })
    const a = mk(); await a.connectPipedrive({ demo: true, remember: true }); await a.connectSlack({ demo: true, remember: true })
    const ch = (await a.channels())[0]!; await a.setDefaultChannel(ch.id)
    a.now = () => Date.now(); a.automation.a.reminders.enabled = true; a.automation.a.claims["L1"] = { by: "x", at: "t" }; await a.automation.poll()
    const crm = a.dynamicCrm(undefined as never), r = req("email:z@z.io"); r.source.questionSet = "senior-living"; r.answers = { firstName: "Z", lastName: "Z", email: "z@z.io", phone: "", organization: "O", metBefore: "no", orgType: ["operator"] } as never
    const ref = await crm.createLead(r); await a.onRequest(r, ref, "new"); a.save()
    const raw = db.get<{ v: string }>("SELECT v FROM kv WHERE k = 'tower.creds'")!.v; assert.match(raw, /^"enc:v1:/, "credentials are sealed at rest"); assert.doesNotMatch(raw, /demo-token/)
    const b = mk(); assert.equal(b.s.rules.length, 1); assert.ok(b.s.deliveries.length >= 2); assert.equal(b.s.deliveries[0]!.id, a.s.deliveries[0]!.id, "newest first")
    assert.equal(b.automation.a.reminders.enabled, true); assert.ok(b.automation.a.claims["L1"]); assert.ok(b.automation.a.poll?.since, "poll cursor restored"); assert.ok(b.s.pd, "remembered creds restored")
    // without remember, nothing credential-like is stored
    const db2 = new Db(join(dir, "n.db")), c = new Tower({ store: new SqliteStore(db2), db: db2, key }); await c.connectPipedrive({ demo: true }); c.save()
    assert.equal(db2.get("SELECT v FROM kv WHERE k = 'tower.creds'"), undefined)
    // a wrong key makes creds unreadable instead of crashing
    const d = new Tower({ store, db, key: loadKey({ SESSION_SECRET: "z".repeat(32) }) }); assert.equal(d.s.pd, undefined)
})

test("legacy tower.json is imported into an empty db on first boot", async () => {
    const dir = tmp(), legacy = join(dir, "tower.json"); writeFileSync(legacy, JSON.stringify({ templates: [], rules: [{ id: "old", name: "old rule", enabled: true, events: ["new"], tracks: [], verifiedOnly: false, channel: "C1", channelName: "x", templateId: "auto" }], deliveries: [], forwardSubmissions: false, remember: false }))
    const db = new Db(join(dir, "a.db")); const t = new Tower({ store: new SqliteStore(db), db, legacyFile: legacy }); assert.equal(t.s.rules[0]!.id, "old")
    await new Promise((r) => setTimeout(r)); assert.ok(db.kvGet("tower.settings"), "imported state was persisted")
    const again = new Tower({ store: new SqliteStore(db), db }); assert.equal(again.s.rules[0]!.id, "old")
})
