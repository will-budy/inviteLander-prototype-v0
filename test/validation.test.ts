import assert from "node:assert/strict"
import { mkdtempSync, existsSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { MemoryStore } from "../server/adapters/store.ts"
import { Tower } from "../server/tower/service.ts"
import { towerRoutes } from "../server/tower/routes.ts"
import { ValidationService } from "../server/validation/service.ts"
import { maskPII, redact } from "../server/validation/recorder.ts"
import { CHECKS, blockProblems } from "../server/validation/suite.ts"

const mk = () => new Tower({ store: new MemoryStore() })

test("offline suite: every check passes (or is skipped) against the fakes, and every call matches the docs", async () => {
    const t = mk(), v = new ValidationService(t, undefined, mkdtempSync(join(tmpdir(), "fx-")))
    const run = await v.run({ tier: "offline" })
    const bad = run.checks.filter((c) => c.status === "fail" || c.status === "warn").map((c) => `${c.id}: ` + c.steps.filter((s) => s.status === "fail" || s.status === "warn").map((s) => `${s.id} ${s.detail}`).join("; "))
    assert.deepEqual(bad, [])
    assert.equal(run.checks.length, CHECKS.filter((c) => c.only !== "live").length)
    assert.equal(run.orphans.length, 0, "marker records cleaned up")
    const mismatches = t.recorder.records.filter((r) => r.runId === run.id && r.docs.verdict === "mismatch" && r.checkId !== "strict.pd-faults")
    assert.deepEqual(mismatches.map((r) => `${r.method} ${r.path}: ${r.docs.reasons}`), [])
    assert.ok(run.calls > 40 && run.tokens > 0)
    // the deliberate undocumented call in strict mode is the one mismatch
    assert.ok(t.recorder.records.some((r) => r.checkId === "strict.pd-faults" && r.docs.verdict === "mismatch"))
})

test("live runs are gated: need real credentials, typed domain, production confirmation, budget", async () => {
    const t = mk(), v = new ValidationService(t)
    await assert.rejects(v.run({ tier: "live" }), /real Pipedrive credentials/)
    await t.connectPipedrive({ demo: true })
    await assert.rejects(v.run({ tier: "live" }), /real Pipedrive credentials/, "demo data is offline only")
})

test("live tier against a stand-in 'real' account: domain confirm, production confirm, budget, marker cleanup", async () => {
    const { fakePipedrive } = await import("../server/tower/fake-pipedrive.ts"), { fakeSlack } = await import("../server/tower/fake-slack.ts")
    const pd = fakePipedrive({ domain: "acme" }), sl = fakeSlack()
    const fetchImpl = ((u: string, i?: RequestInit) => (String(u).includes("slack.com") ? sl.fetch(u, i) : pd.fetch(u, i))) as typeof fetch
    const t = new Tower({ store: new MemoryStore(), fetchImpl })
    await t.connectPipedrive({ companyDomain: "acme", apiToken: "tok", env: "production" })
    await t.connectSlack({ botToken: "xoxb-real" })
    const v = new ValidationService(t, undefined, undefined, 0)
    assert.equal(t.pdView().live, true)
    await assert.rejects(v.run({ tier: "live" }), /Type the company domain "acme"/)
    await assert.rejects(v.run({ tier: "live", confirm: { domain: "acme" } }), /tagged production/)
    t.pd!.meter.dailyLeft = 50
    await assert.rejects(v.run({ tier: "live", confirm: { domain: "acme", production: true } }), /10% of today/)
    t.pd!.meter.dailyLeft = 29000
    const run = await v.run({ tier: "live", stages: [0, 1, 2, 3, 4, 6, 7], slackChannel: "C01LEADS", confirm: { domain: "acme", production: true } })
    const fails = run.checks.filter((c) => c.status === "fail").map((c) => c.id + ": " + c.steps.filter((s) => s.status === "fail").map((s) => s.detail).join("; "))
    assert.deepEqual(fails, [])
    assert.equal(run.tier, "live"); assert.equal(run.target, "acme.pipedrive.com")
    assert.equal(run.orphans.length, 0)
    assert.equal(pd.db.leads.filter((l: any) => String(l.title).startsWith("[VT ")).length, 0, "no marker leads left")
    assert.equal(pd.db.persons.filter((p: any) => String(p.name).startsWith("[VT ")).length, 0, "no marker persons left")
    assert.equal(sl.messages.length, 0, "marker messages deleted")
    assert.ok(t.recorder.records.some((r) => r.runId === run.id && r.integration === "slack"))
    // parity compare needs both tiers
    assert.equal(v.compare().ready, false)
    await v.run({ tier: "offline", stages: [0, 1, 2, 3, 4, 6, 7] })
    const cmp = v.compare() as any; assert.equal(cmp.ready, true); assert.ok(cmp.checks.length > 5)
    // assumptions ledger picks up the live tier
    assert.equal(v.catalog().assumptions.find((a) => a.id === "A6")!.status, "confirmed-live")
    // sweeper: leave a marker lead, find and delete it
    const person = await t.pd!.call<any>("POST", "/api/v2/persons", { body: { name: "[VT old] p", emails: [] } })
    await t.pd!.call("POST", "/api/v1/leads", { body: { title: "[VT old] lead", person_id: person.data.id } })
    const dry = await v.sweep({ dryRun: true }); assert.equal(dry.found.length, 2); assert.equal(dry.deleted.length, 0)
    await assert.rejects(v.sweep({ dryRun: false }), /Type the company domain/)
    const real = await v.sweep({ dryRun: false, confirm: { domain: "acme" } }); assert.equal(real.deleted.length, 2)
})

test("exports redact tokens always and mask PII by default; cURL uses env placeholders", async () => {
    const t = mk(), v = new ValidationService(t)
    await v.run({ tier: "offline", stages: [0, 1, 8] })
    const md = v.export("md", { mask: true }).body, raw = v.export("md", { mask: false }).body
    assert.doesNotMatch(md, /xox[bp]-|xapp-|demo-token/)
    assert.match(v.export("curl", { mask: true }).body, /x-api-token: \$PIPEDRIVE_API_TOKEN|Bearer \$SLACK_BOT_TOKEN/)
    assert.match(v.export("json", { mask: true }).body, /"run"/)
    assert.ok(redact({ apiToken: "abc", nested: { Authorization: "Bearer x", ok: 1 }, s: "xoxb-123-abc" }) as any)
    assert.deepEqual(redact({ apiToken: "abc", s: "xoxb-123-abc" }), { apiToken: "[redacted]", s: "[redacted]" })
    assert.equal(maskPII("will@budy.bot"), "w***@budy.bot"); assert.match(String(maskPII("+14155550123")), /^•••23$/)
    assert.ok(raw.length > 0)
})

test("fixture promotion writes a redacted, masked file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fx-")), t = mk(), v = new ValidationService(t, undefined, dir)
    await v.run({ tier: "offline", stages: [1] })
    const call = t.recorder.records.find((r) => r.operation && r.ok && r.path === "/api/v1/users")!
    const { file } = v.promote(call.id); assert.match(file, /test\/fixtures\/live\//)
    const name = file.split("/").pop()!; assert.ok(existsSync(join(dir, name)))
    assert.doesNotMatch(readFileSync(join(dir, name), "utf8"), /will@budy\.bot/)
})

test("block limit checker catches oversize messages", () => {
    assert.deepEqual(blockProblems([{ type: "header", text: { text: "x" } }]), [])
    assert.ok(blockProblems(Array.from({ length: 51 }, () => ({ type: "divider" }))).length)
    assert.ok(blockProblems([{ type: "section", fields: Array.from({ length: 11 }, () => ({ text: "a" })) }]).length)
})

test("validation routes are localhost-only and serve state/catalog/run", async () => {
    const t = mk(), app = towerRoutes(t)
    assert.equal((await app.request("http://x/validation/state", { headers: { host: "evil.example" } })).status, 403)
    const st = await (await app.request("http://localhost/validation/state")).json() as any; assert.equal(st.liveReady, false)
    const cat = await (await app.request("http://localhost/validation/catalog")).json() as any; assert.ok(cat.checks.length > 15 && cat.assumptions.length > 10)
    const r = await app.request("http://localhost/validation/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tier: "offline", stages: [0] }) })
    assert.equal(r.status, 200); const out = await r.json() as any; assert.ok(out.run.id)
    const live = await app.request("http://localhost/validation/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tier: "live" }) })
    assert.equal(live.status, 400)
    const ex = await app.request(`http://localhost/validation/export?format=md&runId=${out.run.id}`); assert.match(await ex.text(), /Validation run/)
})

test("stage 12 (platform: durability, outbox recovery, redaction, signatures) passes offline", async () => {
    const t = new Tower({ store: new MemoryStore() })
    const run = await new ValidationService(t, undefined, undefined, 0).run({ tier: "offline", stages: [12] })
    assert.equal(run.summary.fail, 0); assert.ok(run.summary.pass >= 2)
})
