import assert from "node:assert/strict"
import { test } from "node:test"
import { formatSlackMessage, slackWebhook } from "../server/adapters/slack.ts"
import { twilioVerifier } from "../server/adapters/twilio.ts"
import { pipedriveCrm } from "../server/adapters/pipedrive.ts"
import { loadDeps } from "../server/config.ts"
import type { InviteRequest } from "../server/types.ts"

/* These check that the real adapters build the requests the providers document. They run against a recording fetch,
   so they prove our side of the contract only — not that a live Twilio/Pipedrive/Slack account accepts it. */

type Call = { url: string; init: RequestInit }
function recorder(respond: (url: string) => { status?: number; body?: unknown } = () => ({})) {
    const calls: Call[] = []
    const fetchImpl = (async (url: string, init: RequestInit) => {
        calls.push({ url: String(url), init })
        const { status = 200, body = {} } = respond(String(url))
        return new Response(JSON.stringify(body), { status })
    }) as unknown as typeof fetch
    return { calls, fetchImpl }
}

const req: InviteRequest = {
    id: "11111111-2222-3333-4444-555555555555", key: "+14155550123", verified: true, phone: "+14155550123", createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z",
    source: { questionSet: "qualifier" }, answers: { role: "founder", companySize: "small", goals: ["inbox"], linkedin: "https://www.linkedin.com/in/ada <b>" },
}

test("twilio: start posts To/Channel with basic auth; check maps approved/404/other", async () => {
    const r = recorder((u) => (u.endsWith("/VerificationCheck") ? { body: { status: "approved" } } : {}))
    const v = twilioVerifier({ accountSid: "ACx", authToken: "tok", serviceSid: "VAx" }, r.fetchImpl)
    await v.start("+14155550123")
    assert.equal(r.calls[0].url, "https://verify.twilio.com/v2/Services/VAx/Verifications")
    assert.equal((r.calls[0].init.headers as any).Authorization, "Basic " + btoa("ACx:tok"))
    assert.equal(String(r.calls[0].init.body), "To=%2B14155550123&Channel=sms")
    assert.equal(await v.check("+14155550123", "123456"), true)
    assert.equal(await twilioVerifier({ accountSid: "a", authToken: "b", serviceSid: "c" }, recorder(() => ({ status: 404 })).fetchImpl).check("+1", "1"), false)
    assert.equal(await twilioVerifier({ accountSid: "a", authToken: "b", serviceSid: "c" }, recorder(() => ({ body: { status: "pending" } })).fetchImpl).check("+1", "1"), false)
    await assert.rejects(twilioVerifier({ accountSid: "a", authToken: "b", serviceSid: "c" }, recorder(() => ({ status: 500 })).fetchImpl).start("+1"))
})

test("pipedrive: person, then lead linked to it, then a note with the answers; update edits the person", async () => {
    const r = recorder((u) => ({ body: { data: u.endsWith("/persons") ? { id: 42 } : { id: "lead-uuid" } } }))
    const crm = pipedriveCrm({ apiToken: "t0k", companyDomain: "budy" }, r.fetchImpl)
    const ref = await crm.createLead(req)
    assert.deepEqual(r.calls.map((c) => c.url), ["https://budy.pipedrive.com/api/v2/persons", "https://budy.pipedrive.com/api/v1/leads", "https://budy.pipedrive.com/api/v1/notes"])
    assert.equal((r.calls[0].init.headers as any)["x-api-token"], "t0k")
    assert.equal(JSON.parse(String(r.calls[1].init.body)).person_id, 42)
    assert.match(JSON.parse(String(r.calls[2].init.body)).content, /Inbox & scheduling/)
    assert.deepEqual(ref, { id: "lead-uuid", personId: "42", url: "https://budy.pipedrive.com/leads/inbox/lead-uuid" })
    r.calls.length = 0
    await crm.updateLead(ref, { ...req, name: "Ada", email: "ada@company.com" })
    assert.equal(r.calls[0].url, "https://budy.pipedrive.com/api/v2/persons/42")
    assert.equal(r.calls[0].init.method, "PATCH")
    assert.equal(JSON.parse(String(r.calls[0].init.body)).emails[0].value, "ada@company.com")
})

test("slack: message carries the key fields and escapes user text", async () => {
    const m = formatSlackMessage(req, { id: "l", url: "https://budy.pipedrive.com/leads/inbox/l" }, "New invite request")
    assert.match(m.text, /\+14155550123/)
    assert.match(m.text, /Founder \/ CEO/)
    assert.ok(!m.text.includes("<b>") && JSON.stringify(m.blocks).includes("&lt;b&gt;"), "user text must be escaped")
    assert.match(JSON.stringify(m.blocks), /Open in Pipedrive/)
    const r = recorder()
    await slackWebhook("https://hooks.slack.test/x", r.fetchImpl).newRequest(req)
    assert.equal(r.calls[0].url, "https://hooks.slack.test/x")
    assert.ok(JSON.parse(String(r.calls[0].init.body)).blocks.length >= 2)
    await assert.rejects(slackWebhook("https://h", recorder(() => ({ status: 500 })).fetchImpl).newRequest(req))
})

const senior: InviteRequest = {
    id: "aaaaaaaa-2222-3333-4444-555555555555", key: "email:sam@acme.org", verified: false, createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z",
    source: { questionSet: "senior-living" },
    answers: { firstName: "Sam", lastName: "Lee", email: "sam@acme.org", phone: "(703) 470-6037", organization: "Acme Senior Living", metBefore: "event", orgType: ["operator", "vendor"] },
}

test("senior living: Slack titles it as an inquiry, shows unverified phone, merges name, lists readable answers", () => {
    const m = formatSlackMessage(senior, undefined, "New Senior Living inquiry")
    assert.match(m.text, /\*Name:\* Sam Lee/)
    assert.match(m.text, /\*Email:\* sam@acme\.org/)
    assert.match(m.text, /\(703\) 470-6037 \(unverified\)/)
    assert.match(m.text, /Yes, at a conference or event/)
    assert.match(m.text, /Senior Living Operator\/Management Company, Technology or Service Vendor/)
    assert.ok(!/First name/.test(m.text), "name parts must not be repeated as answers")
    assert.match(JSON.stringify(m.blocks), /Pipedrive: not linked/)
})

test("senior living: Pipedrive person has no phone when none was given, and the lead is titled as an inquiry", async () => {
    const r = recorder((u) => ({ body: { data: u.endsWith("/persons") ? { id: 7 } : { id: "lead-1" } } }))
    const crm = pipedriveCrm({ apiToken: "t", companyDomain: "budy" }, r.fetchImpl)
    await crm.createLead({ ...senior, answers: { ...senior.answers, phone: "" } })
    const person = JSON.parse(String(r.calls[0].init.body))
    assert.equal(person.name, "Sam Lee")
    assert.equal(person.phones, undefined)
    assert.equal(person.emails[0].value, "sam@acme.org")
    assert.equal(JSON.parse(String(r.calls[1].init.body)).title, "Senior Living inquiry · Sam Lee")
})

test("config: real providers without credentials fail loudly; production needs a secret", () => {
    assert.throws(() => loadDeps({ SMS_PROVIDER: "twilio" }), /TWILIO_ACCOUNT_SID/)
    assert.throws(() => loadDeps({ CRM_PROVIDER: "pipedrive" }), /PIPEDRIVE_API_TOKEN/)
    assert.throws(() => loadDeps({ NOTIFY_PROVIDER: "slack" }), /SLACK_WEBHOOK_URL/)
    assert.throws(() => loadDeps({ SMS_PROVIDER: "tw1lio" }), /must be "fake" or "twilio"/)
    assert.throws(() => loadDeps({ NODE_ENV: "production" }), /SESSION_SECRET/)
    const { deps } = loadDeps({ DATA_FILE: ".data/test-config.json" })
    assert.deepEqual(deps.modes, { sms: "fake", crm: "fake", notify: "fake" })
    assert.equal(loadDeps({ NODE_ENV: "production", SESSION_SECRET: "s", SECRETS_KEY: Buffer.alloc(32, 1).toString("base64"), DATA_FILE: ".data/test-config.json" }).deps.devRoutes, false)
})
