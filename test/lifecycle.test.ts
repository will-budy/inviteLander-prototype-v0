import assert from "node:assert/strict"
import { test } from "node:test"
import { FAKE_CODE, Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { createApp } from "../server/app.ts"
import { fakeCaptcha, turnstile } from "../server/captcha.ts"
import { fakeMessenger, twilioMessenger, twilioSignature, verifyTwilioSignature } from "../server/messenger.ts"
import { canMove, PUBLIC_LABEL, STATES } from "../server/tower/lifecycle.ts"
import { Tower } from "../server/tower/service.ts"
import { Runtime } from "../server/worker.ts"

const PHONE = "+14155550123", qualifier = { role: "founder", companySize: "small", goals: ["inbox", "ops"], linkedin: "ada-lovelace" }
const senior = { firstName: "Sam", lastName: "Lee", email: "sam@acme.org", phone: "", organization: "Acme", metBefore: "event", orgType: ["operator"] }

async function rig(o: { captcha?: boolean } = {}) {
    const messenger = fakeMessenger(); let clock = 1_700_000_000_000
    const tower = new Tower({ store: new MemoryStore(), messenger, publicUrl: "https://invite.example.com" }); tower.now = () => clock
    await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true }); const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    const store = new MemoryStore(), outbox = new Outbox()
    const runtime = new Runtime({ db: tower.db, store, crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(outbox), tower, now: () => clock })
    const app = createApp({ sms: fakeSms(outbox), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(outbox), store, tower, runtime, secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false, now: () => clock, messagingAuthToken: "twilio-token", ...(o.captcha ? { captcha: fakeCaptcha() } : {}) })
    const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => { const r = await app.request("/api" + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }); return { status: r.status, json: (await r.json().catch(() => ({}))) as any } }
    const submit = async (phone = PHONE) => { await post("/send-code", { phone, captchaToken: "ok" }); const token = (await post("/verify-code", { phone, code: FAKE_CODE })).json.token; return post("/submit", { phone, token, questionSet: "qualifier", answers: qualifier }) }
    return { tower, runtime, app, post, submit, messenger, store, advance: (ms: number) => { clock += ms }, pd: tower.pdDemo! }
}

test("state machine: forward is free, backward is refused, activated is final, declined/no-response can be reopened", () => {
    assert.ok(canMove("requested", "invited").ok); assert.ok(canMove("claimed", "contacted").ok)
    assert.equal(canMove("invited", "claimed").ok, false); assert.equal(canMove("claimed", "claimed").ok, false); assert.equal(canMove("activated", "invited").ok, false)
    assert.ok(canMove("declined", "contacted").ok); assert.ok(canMove("no-response", "invited").ok); assert.equal(canMove("declined", "requested").ok, false)
    for (const s of STATES) assert.ok(PUBLIC_LABEL[s].title && !/@|\+\d/.test(PUBLIC_LABEL[s].detail))
})

test("submit creates a lifecycle row and a public status token; the status page exposes only a plain-language state", async () => {
    const r = await rig(); const res = await r.submit(); assert.equal(res.status, 200); assert.ok(res.json.status && res.json.status.length >= 20)
    const s = await r.app.request("/api/status/" + res.json.status); const j = (await s.json()) as any
    assert.equal(s.status, 200); assert.equal(j.state, "requested"); assert.ok(j.title); assert.deepEqual(Object.keys(j).sort(), ["createdAt", "detail", "state", "title", "updatedAt"], "no ids, names, phones or emails")
    assert.equal((await r.app.request("/api/status/not-a-real-token-xyz")).status, 404); assert.equal((await r.app.request("/api/status/" + "a".repeat(100))).status, 404)
    // the lead id was attached once the CRM step ran, and the timeline starts
    const row = r.tower.lifecycle.byToken(res.json.status)!; assert.ok(row.lead_id); assert.ok(r.tower.db.get("SELECT 1 AS x FROM lead_events WHERE lead_id = ? AND kind = 'lifecycle.requested'", row.lead_id))
    // repeat submission keeps the same token
    assert.equal((await r.submit()).json.status, res.json.status)
    // the status endpoint is rate limited per IP
    let last = 200; for (let i = 0; i < 125; i++) last = (await r.app.request("/api/status/nope", { headers: { "x-forwarded-for": "9.9.9.9" } })).status; assert.equal(last, 429)
})

test("transitions log the timeline, mirror a note to the Pipedrive lead through the outbox, and Slack claim / assign move the lead to claimed", async () => {
    const r = await rig(); const res = await r.submit(); const row = r.tower.lifecycle.byToken(res.json.status)!, lead = row.lead_id!
    r.tower.lifecycle.transition(lead, "contacted", { actor: "will@budy.bot", note: "called" })
    assert.throws(() => r.tower.lifecycle.transition(lead, "requested"), /cannot move back/)
    assert.equal(r.tower.lifecycle.advance(lead, "claimed"), undefined, "automatic triggers are silent when already past that state")
    await r.runtime.worker.runOnce()
    const notes = (r.pd.db.notes as any[]).filter((n) => String(n.lead_id) === lead || n.content?.includes("Status:")); assert.ok(notes.some((n) => /requested → contacted \(by will@budy\.bot\) — called/.test(n.content)), JSON.stringify(notes))
    assert.deepEqual(r.tower.db.all<{ kind: string }>("SELECT kind FROM lead_events WHERE lead_id = ? AND kind LIKE 'lifecycle.%' ORDER BY id", lead).map((e) => e.kind), ["lifecycle.requested", "lifecycle.contacted"])
    // a Slack claim click on a fresh request
    const r2 = await rig(); const s2 = await r2.submit("+14155550999"); const row2 = r2.tower.lifecycle.byToken(s2.json.status)!
    const parent = r2.tower.s.deliveries.find((d) => d.leadId === row2.lead_id && d.purpose === "channel")!; await r2.tower.simulateClick(parent.id, "tower_claim", "U_JAE")
    assert.equal(r2.tower.lifecycle.byLead(row2.lead_id!)!.state, "claimed")
    // assigning in the tower
    const r3 = await rig(); const s3 = await r3.submit("+14155550888"); const l3 = r3.tower.lifecycle.byToken(s3.json.status)!.lead_id!
    await r3.tower.act("assign", [l3], { ownerId: 2 }, "will@budy.bot"); assert.equal(r3.tower.lifecycle.byLead(l3)!.state, "claimed")
    // sweep: contacted/invited with no outcome becomes no-response; 0 disables
    r.advance(15 * 86_400_000); assert.equal(r.tower.lifecycle.sweep(), 1); assert.equal(r.tower.lifecycle.byLead(lead)!.state, "no-response")
    r.tower.automation.applySettings({ lifecycle: { noResponseDays: 0 } }); assert.equal(r.tower.lifecycle.sweep(), 0)
})

test("send invite: texts the requester, moves to invited; a transient provider failure is retried by the worker, a permanent one dead-letters; placeholders are checked", async () => {
    const r = await rig(); const res = await r.submit(); const lead = r.tower.lifecycle.byToken(res.json.status)!.lead_id!
    await assert.rejects(r.tower.lifecycle.sendInvite(lead, {}), /invite link/)
    r.tower.automation.applySettings({ lifecycle: { invite: { link: "https://app.budy.bot/join/abc" } } })
    const m = await r.tower.lifecycle.sendInvite(lead, { actor: "will@budy.bot" }); assert.equal(m.status, "sent")
    assert.equal(r.messenger.sent[0]!.to, PHONE); assert.match(r.messenger.sent[0]!.body, /^Hi Ada|^Hi there|^Hi \w+, your Budy invite is ready: https:\/\/app\.budy\.bot\/join\/abc$/)
    assert.equal(r.tower.lifecycle.byLead(lead)!.state, "invited")
    // transient failure on a second request: queued, then delivered by the worker
    const r2 = await rig(); const s2 = await r2.submit(); const l2 = r2.tower.lifecycle.byToken(s2.json.status)!.lead_id!; r2.tower.automation.applySettings({ lifecycle: { invite: { link: "https://x.test/j" } } })
    r2.messenger.failNext(503); const q = await r2.tower.lifecycle.sendInvite(l2, {}); assert.equal(q.status, "queued"); assert.equal(r2.messenger.sent.length, 0)
    r2.advance(60_000); await r2.runtime.worker.runOnce(); assert.equal(r2.tower.lifecycle.message(q.id)!.status, "sent"); assert.equal(r2.messenger.sent.length, 1)
    // permanent failure (bad number): failed, job dead, state still moved (the process step happened; the delivery did not)
    const r3 = await rig(); const s3 = await r3.submit(); const l3 = r3.tower.lifecycle.byToken(s3.json.status)!.lead_id!; r3.tower.automation.applySettings({ lifecycle: { invite: { link: "https://x.test/j" } } })
    r3.messenger.failNext(400, "21211"); const f = await r3.tower.lifecycle.sendInvite(l3, {}); assert.equal(f.status, "failed"); assert.equal(r3.tower.queue.stats().dead, 1)
    // unfilled placeholder
    await assert.rejects(r3.tower.lifecycle.sendInvite(l3, { text: "Hi {{nope}} {{link}}" }), /placeholder|empty/)
    assert.throws(() => r.tower.automation.applySettings({ lifecycle: { invite: { link: "http://insecure.example" } } }), /https/)
})

test("requester confirmation text is opt-in, only for verified phones, and sent once", async () => {
    const off = await rig(); await off.submit(); assert.equal(off.messenger.sent.length, 0)
    const r = await rig(); r.tower.automation.applySettings({ lifecycle: { confirmation: { enabled: true } } })
    const res = await r.submit(); assert.equal(r.messenger.sent.length, 1); assert.match(r.messenger.sent[0]!.body, new RegExp(`https://invite\\.example\\.com/status/${res.json.status}`))
    await r.submit(); assert.equal(r.messenger.sent.length, 1, "a repeat submission does not text again")
    // unverified (senior-living by email) never gets a text
    await r.post("/lead", { questionSet: "senior-living", answers: { ...senior, phone: "(703) 470-6037" } }); assert.equal(r.messenger.sent.length, 1)
})

test("Twilio delivery receipts: signature required, status progresses, late receipts do not regress it, failures are recorded on the timeline", async () => {
    const r = await rig(); r.tower.automation.applySettings({ lifecycle: { invite: { link: "https://x.test/j" } } })
    const res = await r.submit(); const lead = r.tower.lifecycle.byToken(res.json.status)!.lead_id!; const m = await r.tower.lifecycle.sendInvite(lead, {})
    const sid = r.tower.lifecycle.message(m.id)!.provider_id!, url = "https://invite.example.com/api/messaging/twilio/status"
    const hook = (params: Record<string, string>, sig?: string) => r.app.request("/api/messaging/twilio/status", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sig ?? twilioSignature("twilio-token", url, params) }, body: new URLSearchParams(params) })
    assert.equal((await hook({ MessageSid: sid, MessageStatus: "delivered" }, "bad")).status, 403)
    assert.equal(r.tower.lifecycle.message(m.id)!.status, "sent")
    assert.equal((await hook({ MessageSid: sid, MessageStatus: "delivered" })).status, 204); assert.equal(r.tower.lifecycle.message(m.id)!.status, "delivered")
    await hook({ MessageSid: sid, MessageStatus: "sent" }); assert.equal(r.tower.lifecycle.message(m.id)!.status, "delivered", "a late 'sent' does not undo 'delivered'")
    await hook({ MessageSid: sid, MessageStatus: "undelivered", ErrorCode: "30003" }); assert.equal(r.tower.lifecycle.message(m.id)!.status, "undelivered")
    assert.ok(r.tower.db.get("SELECT 1 AS x FROM lead_events WHERE lead_id = ? AND kind = 'message.undelivered'", lead))
    assert.equal((await hook({ MessageSid: "SMunknown", MessageStatus: "delivered" })).status, 204)
    assert.equal(verifyTwilioSignature(undefined, url, {}, "x"), false)
    // the documented algorithm on Twilio's published example (twilio.com/docs/usage/security)
    const p = { Digits: "1234", To: "+18005551212", From: "+14158675310", Caller: "+14158675310", CallSid: "CA1234567890ABCDE" }
    assert.equal(twilioSignature("12345", "https://example.com/myapp.php?foo=1&bar=2", p), "L/OH5YylLD5NRKLltdqwSvS0BnU=")
})

test("Twilio messenger request shape, error mapping and the fake's contract", async () => {
    let seen: { url: string; auth: string | null; body: string } | undefined
    const ok = twilioMessenger({ accountSid: "AC123", authToken: "tok", from: "+15005550006", fetchImpl: (async (u: any, init: any) => { seen = { url: String(u), auth: new Headers(init.headers).get("authorization"), body: String(init.body) }; return new Response(JSON.stringify({ sid: "SM1", status: "queued" }), { status: 201 }) }) as typeof fetch })
    assert.deepEqual(await ok.send("+14155550123", "hi", { statusCallback: "https://x/cb" }), { providerId: "SM1", status: "queued" })
    assert.equal(seen!.url, "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json"); assert.equal(seen!.auth, "Basic " + Buffer.from("AC123:tok").toString("base64")); assert.match(seen!.body, /To=%2B14155550123/); assert.match(seen!.body, /From=%2B15005550006/); assert.match(seen!.body, /StatusCallback=https%3A%2F%2Fx%2Fcb/)
    const bad = twilioMessenger({ accountSid: "AC", authToken: "t", messagingServiceSid: "MG1", fetchImpl: (async () => new Response(JSON.stringify({ code: 21211, message: "Invalid 'To' Phone Number" }), { status: 400 })) as typeof fetch })
    await assert.rejects(bad.send("+1", "x"), (e: any) => e.status === 400 && e.code === "21211")
    assert.throws(() => twilioMessenger({ accountSid: "a", authToken: "b" }), /TWILIO_FROM/)
    await assert.rejects(fakeMessenger().send("12345", "x"), /invalid destination/)
})

test("captcha: required on send-code and lead when configured, fails closed, Turnstile request shape", async () => {
    const r = await rig({ captcha: true })
    assert.equal((await r.post("/send-code", { phone: PHONE })).json.error, "captcha_failed"); assert.equal((await r.post("/send-code", { phone: PHONE, captchaToken: "nope" })).json.error, "captcha_failed"); assert.equal((await r.post("/send-code", { phone: PHONE, captchaToken: "ok" })).status, 200)
    assert.equal((await r.post("/lead", { questionSet: "senior-living", answers: senior })).json.error, "captcha_failed"); assert.equal((await r.post("/lead", { questionSet: "senior-living", answers: senior, captchaToken: "ok" })).status, 200)
    const cfg = (await (await r.app.request("/api/config")).json()) as any; assert.equal(cfg.captcha.provider, "fake"); assert.ok(cfg.captcha.siteKey)
    let seen = ""; const t = turnstile("sek", "site", (async (_u: any, init: any) => { seen = String(init.body); return new Response(JSON.stringify({ success: seen.includes("response=good") })) }) as typeof fetch)
    assert.equal(await t.verify("good", "1.2.3.4"), true); assert.match(seen, /secret=sek/); assert.match(seen, /remoteip=1\.2\.3\.4/); assert.equal(await t.verify("bad"), false); assert.equal(await t.verify(undefined), false)
    assert.equal(await turnstile("s", "k", (async () => { throw new Error("down") }) as never).verify("good"), false, "network failure fails closed")
})

test("per-email limit on the unverified intake stops one address submitting in a loop", async () => {
    const r = await rig(); const codes = []; for (let i = 0; i < 5; i++) codes.push((await r.post("/lead", { questionSet: "senior-living", answers: senior })).status)
    assert.deepEqual(codes, [200, 200, 200, 429, 429])
})
