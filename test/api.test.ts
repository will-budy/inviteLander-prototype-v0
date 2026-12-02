import assert from "node:assert/strict"
import { test } from "node:test"
import { createApp, type Deps } from "../server/app.ts"
import { FAKE_CODE, Outbox, fakeCrm, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"

const PHONE = "+14155550123"

function harness(over: Partial<Deps> = {}) {
    const outbox = new Outbox()
    const store = new MemoryStore()
    let t = 1_700_000_000_000
    const deps: Deps = {
        sms: fakeSms(outbox), crm: fakeCrm(outbox), notifier: fakeNotifier(outbox), store, secret: "test-secret",
        allowedOrigins: ["http://localhost:5173"], modes: { sms: "fake", crm: "fake", notify: "fake" }, outbox, devRoutes: true, now: () => t, ...over,
    }
    const app = createApp(deps)
    const call = async (path: string, body?: unknown, headers: Record<string, string> = {}) => {
        const res = await app.request("/api" + path, body === undefined ? { headers } : { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) })
        const text = await res.text()
        let json: any = {}
        try { json = JSON.parse(text) } catch { /* non-JSON body, e.g. a 404 */ }
        return { status: res.status, json, res }
    }
    const verify = async (phone = PHONE) => {
        await call("/send-code", { phone })
        return (await call("/verify-code", { phone, code: FAKE_CODE })).json.token as string
    }
    return { app, call, verify, outbox, store, advance: (ms: number) => { t += ms } }
}

const qualifier = { role: "founder", companySize: "small", goals: ["inbox", "ops"], linkedin: "ada-lovelace" }

test("full lifecycle: verify → submit → stored, CRM lead, Slack message with the key fields", async () => {
    const h = harness()
    assert.equal((await h.call("/send-code", { phone: PHONE })).status, 200)
    assert.equal((await h.call("/verify-code", { phone: PHONE, code: "000000" })).status, 400)
    const token = await h.verify()
    assert.ok(token)

    const r = await h.call("/submit", { phone: PHONE, token, questionSet: "qualifier", answers: qualifier, meta: { layout: "stepped", choiceStyle: "cards", verify: "first" } })
    assert.equal(r.status, 200)
    assert.equal(r.json.duplicate, false)

    const saved = await h.store.get(PHONE)
    assert.equal(saved?.answers.linkedin, "https://www.linkedin.com/in/ada-lovelace")
    assert.ok(saved?.crm?.id)

    const events = h.outbox.list()
    const slack = events.find((e) => e.kind === "slack")!
    for (const needle of [PHONE, "linkedin.com/in/ada-lovelace", "Founder / CEO", "Inbox & scheduling", "Operations follow-through", "Small"]) assert.ok(slack.detail.includes(needle), needle)
    assert.ok(events.some((e) => e.kind === "crm" && /created/.test(e.summary)))
})

test("submit requires a valid token for that same phone", async () => {
    const h = harness()
    const token = await h.verify()
    assert.equal((await h.call("/submit", { phone: PHONE, token: "bad", questionSet: "minimal", answers: { linkedin: "ada-lovelace" } })).status, 401)
    assert.equal((await h.call("/submit", { phone: "+14155550199", token, questionSet: "minimal", answers: { linkedin: "ada-lovelace" } })).status, 401)
    h.advance(31 * 60_000)
    assert.equal((await h.call("/submit", { phone: PHONE, token, questionSet: "minimal", answers: { linkedin: "ada-lovelace" } })).status, 401)
})

test("invalid answers are rejected with per-field errors and nothing is stored", async () => {
    const h = harness()
    const token = await h.verify()
    const r = await h.call("/submit", { phone: PHONE, token, questionSet: "qualifier", answers: { role: "wizard", goals: [] } })
    assert.equal(r.status, 422)
    assert.ok(r.json.fields.role && r.json.fields.goals && r.json.fields.linkedin)
    assert.equal(await h.store.get(PHONE), undefined)
    assert.equal((await h.call("/submit", { phone: PHONE, token, questionSet: "nope", answers: {} })).status, 400)
})

test("resubmitting the same phone updates one request and one CRM lead, not duplicates", async () => {
    const h = harness()
    const token = await h.verify()
    await h.call("/submit", { phone: PHONE, token, questionSet: "qualifier", answers: qualifier })
    const again = await h.call("/submit", { phone: PHONE, token, questionSet: "qualifier", answers: { ...qualifier, role: "exec" } })
    assert.equal(again.json.duplicate, true)
    assert.equal((await h.store.list()).length, 1)
    assert.equal(h.outbox.list().filter((e) => e.kind === "crm" && /created/.test(e.summary)).length, 1)
    assert.equal((await h.store.get(PHONE))?.answers.role, "exec")
})

test("extra adds name and work email, rejects personal email", async () => {
    const h = harness()
    const token = await h.verify()
    assert.equal((await h.call("/extra", { phone: PHONE, token, name: "Ada" })).status, 404) // no request yet
    await h.call("/submit", { phone: PHONE, token, questionSet: "minimal", answers: { linkedin: "ada-lovelace" } })
    assert.equal((await h.call("/extra", { phone: PHONE, token, email: "ada@gmail.com" })).status, 422)
    assert.equal((await h.call("/extra", { phone: PHONE, token, name: "Ada Lovelace", email: "ada@company.com" })).status, 200)
    const saved = await h.store.get(PHONE)
    assert.equal(saved?.name, "Ada Lovelace")
    assert.equal(saved?.email, "ada@company.com")
    assert.match(h.outbox.list().find((e) => e.kind === "slack" && /updated/.test(e.summary))!.detail, /ada@company\.com/)
})

test("a CRM or Slack outage never loses the verified request, and is recorded", async () => {
    const h = harness({
        crm: { createLead: async () => { throw new Error("pipedrive down") }, updateLead: async () => {} },
        notifier: { newRequest: async () => { throw new Error("slack down") }, requestUpdated: async () => {} },
    })
    const token = await h.verify()
    const r = await h.call("/submit", { phone: PHONE, token, questionSet: "minimal", answers: { linkedin: "ada-lovelace" } })
    assert.equal(r.status, 200)
    assert.deepEqual((await h.store.get(PHONE))?.errors, ["crm", "notify"])
})

test("rate limits: codes per phone, verify attempts per phone", async () => {
    const h = harness()
    for (let i = 0; i < 5; i++) assert.equal((await h.call("/send-code", { phone: PHONE })).status, 200)
    assert.equal((await h.call("/send-code", { phone: PHONE })).status, 429)
    const h2 = harness()
    for (let i = 0; i < 10; i++) assert.equal((await h2.call("/verify-code", { phone: PHONE, code: "000000" })).status, 400)
    assert.equal((await h2.call("/verify-code", { phone: PHONE, code: FAKE_CODE })).status, 429)
})

test("bad phone numbers are rejected; CORS only allows the configured origin", async () => {
    const h = harness()
    assert.equal((await h.call("/send-code", { phone: "+11155550123" })).status, 400)
    assert.equal((await h.call("/send-code", { phone: "nope" })).status, 400)
    const ok = await h.call("/health", undefined, { Origin: "http://localhost:5173" })
    assert.equal(ok.res.headers.get("access-control-allow-origin"), "http://localhost:5173")
    const other = await h.call("/health", undefined, { Origin: "https://evil.example" })
    assert.notEqual(other.res.headers.get("access-control-allow-origin"), "https://evil.example")
})

test("dev routes are absent when disabled; config reports fake vs live", async () => {
    const h = harness({ devRoutes: false })
    assert.equal((await h.call("/dev/outbox")).status, 404)
    const cfg = (await harness().call("/config")).json
    assert.equal(cfg.testCode, FAKE_CODE)
    assert.equal(cfg.modes.sms, "fake")
    assert.equal((await harness({ modes: { sms: "live", crm: "fake", notify: "fake" } }).call("/config")).json.testCode, undefined)
})
