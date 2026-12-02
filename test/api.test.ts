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

const senior = { firstName: "Sam", lastName: "Lee", email: "Sam@Acme.org", phone: "", organization: "Acme Senior Living", metBefore: "event", orgType: ["operator", "vendor"] }

test("senior living: /lead needs no phone verification, stores unverified, creates a lead and a Slack inquiry", async () => {
    const h = harness()
    const r = await h.call("/lead", { questionSet: "senior-living", answers: senior, meta: { layout: "pages", choiceStyle: "list" } })
    assert.equal(r.status, 200)
    assert.equal(r.json.duplicate, false)
    const saved = await h.store.get("email:sam@acme.org")
    assert.equal(saved?.verified, false)
    assert.equal(saved?.phone, undefined)
    assert.equal(saved?.source.layout, "pages")
    const slack = h.outbox.list().find((e) => e.kind === "slack")!
    assert.match(slack.summary, /senior living inquiry/i)
    assert.ok(slack.detail.includes("Sam Lee") && slack.detail.includes("Acme Senior Living") && slack.detail.includes("Technology or Service Vendor"))
    assert.ok(h.outbox.list().some((e) => e.kind === "crm" && /created/.test(e.summary)))
})

test("senior living: same email (any case) updates one request; optional phone is kept when given", async () => {
    const h = harness()
    await h.call("/lead", { questionSet: "senior-living", answers: senior })
    const again = await h.call("/lead", { questionSet: "senior-living", answers: { ...senior, email: "sam@acme.org", phone: "(703) 470-6037" } })
    assert.equal(again.json.duplicate, true)
    assert.equal((await h.store.list()).length, 1)
    assert.equal((await h.store.get("email:sam@acme.org"))?.phone, "(703) 470-6037")
})

test("senior living: validation errors, honeypot, endpoint separation and rate limit", async () => {
    const h = harness()
    const bad = await h.call("/lead", { questionSet: "senior-living", answers: { ...senior, email: "nope", orgType: [] } })
    assert.equal(bad.status, 422)
    assert.ok(bad.json.fields.email && bad.json.fields.orgType)
    // honeypot: looks like success, stores nothing
    const bot = await h.call("/lead", { questionSet: "senior-living", answers: senior, website: "http://spam.example" })
    assert.equal(bot.status, 200)
    assert.equal((await h.store.list()).length, 0)
    // invite sets can't use /lead, and senior living can't use the verified /submit
    assert.equal((await h.call("/lead", { questionSet: "minimal", answers: { linkedin: "ada-lovelace" } })).status, 400)
    const token = await h.verify()
    assert.equal((await h.call("/submit", { phone: PHONE, token, questionSet: "senior-living", answers: senior })).status, 400)
    // 10 per hour per IP: 3 /lead calls used above, 7 more fill it, the 11th is refused
    for (let i = 0; i < 7; i++) assert.equal((await h.call("/lead", { questionSet: "senior-living", answers: { ...senior, email: `u${i}@acme.org` } })).status, 200)
    assert.equal((await h.call("/lead", { questionSet: "senior-living", answers: senior })).status, 429)
})

test("senior living E: the extended answers are stored and reach Slack and the CRM with readable labels", async () => {
    const h = harness()
    const r = await h.call("/lead", {
        questionSet: "senior-living-extended",
        answers: { ...senior, workOn: ["inbox", "comms"], teamSize: "40", teammates: "3", inspiration: "Free up my team <b>now</b>." },
        meta: { layout: "pages", choiceStyle: "list" },
    })
    assert.equal(r.status, 200)
    const saved = await h.store.get("email:sam@acme.org")
    assert.deepEqual(saved?.answers.workOn, ["inbox", "comms"])
    assert.equal(saved?.answers.teamSize, "40")
    const slack = h.outbox.list().find((e) => e.kind === "slack")!
    for (const needle of ["Inbox & scheduling", "Customer & stakeholder communication", "Team size:", "40", "Free up my team <b>now</b>."]) assert.ok(slack.detail.includes(needle), needle)
    const crm = h.outbox.list().find((e) => e.kind === "crm")!
    assert.ok(crm.detail.includes("AI teammates: 3"))
    assert.equal((await h.call("/lead", { questionSet: "senior-living-extended", answers: { ...senior, teamSize: "lots" } })).status, 422)
})
