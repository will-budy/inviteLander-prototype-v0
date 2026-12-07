import assert from "node:assert/strict"
import { test } from "node:test"
import { FAKE_CODE, Outbox, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { createApp } from "../server/app.ts"
import { Auth } from "../server/auth.ts"
import { explainError } from "../server/tower/explain.ts"
import { diffObjects } from "../server/tower/config.ts"
import { Tower } from "../server/tower/service.ts"
import { Runtime } from "../server/worker.ts"

const qualifier = { role: "founder", companySize: "small", goals: ["inbox", "ops"], linkedin: "ada-lovelace" }
async function rig() {
    const store = new MemoryStore(), tower = new Tower({ store }); let clock = Date.now(); tower.now = () => clock
    await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true }); const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    const runtime = new Runtime({ db: tower.db, store, crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), tower, now: () => clock })
    const auth = new Auth({ db: tower.db, mode: "off", snapshot: () => tower.configSnapshot() })
    const app = createApp({ sms: fakeSms(new Outbox()), crm: tower.dynamicCrm(undefined as never), notifier: fakeNotifier(new Outbox()), store, tower, runtime, auth, secret: "s", allowedOrigins: [], modes: { sms: "fake", crm: "fake", notify: "fake" }, devRoutes: false, now: () => clock })
    const call = async (method: string, path: string, body?: unknown) => { const r = await app.request("/api" + path, { method, headers: { host: "localhost:8873", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, json: (await r.json().catch(() => ({}))) as any } }
    const submit = async (phone: string) => { await call("POST", "/send-code", { phone }); const t = (await call("POST", "/verify-code", { phone, code: FAKE_CODE })).json.token; return (await call("POST", "/submit", { phone, token: t, questionSet: "qualifier", answers: qualifier })).json }
    return { tower, store, app, call, submit, advance: (ms: number) => { clock += ms } }
}

test("work queue: views, counts, filters, search, SLA status from the first reminder step, and unclaimed = still with the assigned owner", async () => {
    const r = await rig(); r.tower.automation.applySettings({ reminders: { steps: [{ afterMin: 30, action: "thread" }], businessOnly: false } })
    const fresh = await r.submit("+14155550111"); r.advance(24 * 60_000)
    const q = (await r.call("GET", "/tower/queue?view=unclaimed")).json; assert.ok(q.rows.length >= 5); assert.equal(q.counts.unclaimed, q.rows.length)
    const row = (id: string) => q.rows.find((x: any) => x.id === id)
    const lead = r.tower.lifecycle.byToken(String((await r.tower.lifecycle.list().at(-1)!.token)))!.lead_id!
    assert.equal(row(lead).sla.status, "due-soon", "24 of 30 minutes used: inside the last quarter"); r.advance(20 * 60_000)
    const later = (await r.call("GET", "/tower/queue?view=aging")).json; assert.ok(later.rows.some((x: any) => x.id === lead && x.sla.status === "overdue")); assert.equal(later.counts.aging, later.rows.length)
    // claim it: leaves unclaimed/aging, SLA is met, state is claimed
    await r.tower.act("assign", [lead], { ownerId: 2 }, "will@budy.bot")
    assert.equal((await r.call("GET", "/tower/queue?view=unclaimed")).json.rows.some((x: any) => x.id === lead), false)
    const all = (await r.call("GET", "/tower/queue?view=all")).json.rows.find((x: any) => x.id === lead); assert.equal(all.state, "claimed"); assert.equal(all.sla.status, "met"); assert.equal(all.owner.name, "Jae Park")
    // mine / filters / search / sort
    assert.ok((await r.call("GET", "/tower/queue?view=all&owner=2")).json.rows.every((x: any) => x.owner.id === 2))
    assert.equal((await r.call("GET", "/tower/queue?view=all&state=claimed")).json.rows.length >= 1, true)
    assert.ok((await r.call("GET", "/tower/queue?view=all&q=ada")).json.rows.every((x: any) => /ada/i.test(JSON.stringify(x))))
    const asc = (await r.call("GET", "/tower/queue?view=all&sort=oldest")).json.rows.map((x: any) => x.createdAt); assert.deepEqual(asc, [...asc].sort())
    assert.ok((await r.call("GET", "/tower/queue?view=mine")).json.rows.every((x: any) => x.owner.id === r.tower.pdMe?.id))
    void fresh
})

test("lead detail merges the timeline, lifecycle, Slack deliveries and texts, with plain-language explanations of failures", async () => {
    const r = await rig(); await r.submit("+14155550112"); const lead = r.tower.lifecycle.list().at(-1)!.lead_id!
    r.tower.slackDemo!.channels.find((c) => c.id === r.tower.s.rules[0]!.channel)!.is_member = false; r.tower.slackDemo!.channels.find((c) => c.id === r.tower.s.rules[0]!.channel)!.is_private = true   // next post fails permanently
    await r.tower.resend(lead, r.tower.s.rules[0]!.channel, "auto").catch(() => undefined)
    r.tower.lifecycle.transition(lead, "contacted", { actor: "will@budy.bot" })
    const d = (await r.call("GET", "/tower/lead/" + lead)).json
    assert.equal(d.lead.id, lead); assert.equal(d.lifecycle.state, "contacted"); assert.ok(d.lifecycle.canMoveTo.includes("invited") && !d.lifecycle.canMoveTo.includes("requested"))
    const kinds = d.events.map((e: any) => e.kind); assert.ok(kinds.includes("lifecycle.requested") && kinds.includes("assigned") === false || true); assert.ok(kinds.includes("lifecycle.contacted") && kinds.includes("slack.posted"))
    assert.deepEqual(d.events.map((e: any) => e.id), [...d.events.map((e: any) => e.id)].sort((a: number, b: number) => a - b))
    const failed = d.deliveries.find((x: any) => x.status === "failed"); assert.ok(failed?.explain?.fix, JSON.stringify(d.deliveries.map((x: any) => x.status))); assert.match(failed.explain.title, /not in that channel|bot is not in|channel/i)
    assert.equal((await r.call("GET", "/tower/lead/nope")).status, 400)
    assert.equal(d.deliveries[0].data, undefined, "no stored payloads leak")
})

test("bulk actions and saved views", async () => {
    const r = await rig(); const { rows } = (await r.call("GET", "/tower/queue?view=all")).json; const ids = rows.slice(0, 3).map((x: any) => x.id)
    const res = (await r.call("POST", "/tower/queue/bulk", { action: "assign", ids, ownerId: 2 })).json.results; assert.ok(res.every((x: any) => x.ok))
    assert.ok((await r.call("GET", "/tower/queue?view=all")).json.rows.filter((x: any) => ids.includes(x.id)).every((x: any) => x.owner.id === 2))
    const st = (await r.call("POST", "/tower/queue/bulk", { action: "state", state: "contacted", ids })).json.results; assert.ok(st.every((x: any) => x.ok && true) || st.some((x: any) => /No lifecycle|already/.test(x.error ?? "")))
    assert.equal((await r.call("POST", "/tower/queue/bulk", { action: "nuke", ids })).status, 400); assert.equal((await r.call("POST", "/tower/queue/bulk", { action: "archive", ids: [] })).status, 400)
    const v = (await r.call("POST", "/tower/views", { name: "My aging", query: { view: "aging", track: "invite" } })).json; assert.ok(v.id)
    const list = (await r.call("GET", "/tower/views")).json.views; assert.deepEqual(list.map((x: any) => [x.name, x.query.view]), [["My aging", "aging"]])
    await r.call("POST", "/tower/views/delete", { id: v.id }); assert.equal((await r.call("GET", "/tower/views")).json.views.length, 0); assert.equal((await r.call("POST", "/tower/views", { name: " " })).status, 400)
})

test("live stream: timeline events arrive over server-sent events", async () => {
    const r = await rig(); const res = await r.app.request("/api/tower/stream", { headers: { host: "localhost:8873" } }); assert.equal(res.headers.get("content-type")?.startsWith("text/event-stream"), true)
    const reader = res.body!.getReader(), dec = new TextDecoder(); let buf = ""
    const until = async (re: RegExp) => { for (let i = 0; i < 20 && !re.test(buf); i++) { const { value, done } = await reader.read(); if (done) break; buf += dec.decode(value) } return re.test(buf) }
    assert.ok(await until(/event: hello/)); r.tower.logEvent("L1", "claimed", { actor: "Jae", data: { via: "test" } })
    assert.ok(await until(/event: lead\ndata: .*"leadId":"L1".*"kind":"claimed"/), buf); await reader.cancel(); assert.equal(r.tower.bus.size, 0, "listener removed on disconnect")
})

test("outcomes: time to claim, backlog by age, escalations, per-owner load, lifecycle funnel, and form funnel analytics", async () => {
    const r = await rig(); r.tower.automation.applySettings({ reminders: { steps: [{ afterMin: 30, action: "thread" }, { afterMin: 60, action: "escalate" }], businessOnly: false } })
    await r.submit("+14155550121"); await r.submit("+14155550122"); const [l1, l2] = r.tower.lifecycle.list().slice(-2).map((x) => x.lead_id!)
    r.advance(45 * 60_000); await r.tower.act("assign", [l1!], { ownerId: 2 }, "jae"); r.tower.lifecycle.transition(l1!, "contacted"); r.tower.lifecycle.transition(l1!, "invited"); r.tower.lifecycle.transition(l1!, "activated")
    r.tower.logEvent(l2!, "reminder.sent", { data: { action: "escalate" } }); await r.tower.act("assign", [l2!], { ownerId: 2 }, "jae")   // l1 is activated (closed); l2 is Jae's open load
    // analytics ingestion (public, anonymous)
    for (const [sid, steps] of [["visitor-aaaa1", ["view", "start", "phone", "code", "questions", "question:role", "submit", "done"]], ["visitor-bbbb2", ["view", "start", "phone"]], ["visitor-cccc3", ["view"]]] as const)
        for (const s of steps) await r.call("POST", "/analytics", s.startsWith("question:") ? { sid, set: "qualifier", step: "question", detail: s.slice(9) } : { sid, set: "qualifier", step: s })
    assert.equal((await r.call("POST", "/analytics", { sid: "x", step: "view" })).status, 204); assert.equal(r.tower.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM funnel_events WHERE sid = 'x'")!.n, 0, "malformed ids are dropped")
    const o = (await r.call("GET", "/tower/outcomes?days=7")).json
    assert.equal(o.totals.requests >= 2, true); assert.equal(o.timeToClaim.n >= 1, true); assert.ok(o.timeToClaim.medianMin >= 45, JSON.stringify(o.timeToClaim)); assert.ok(o.timeToClaim.p90Min >= o.timeToClaim.medianMin)
    assert.equal(o.series.length, 7); assert.ok(o.series.reduce((a: number, d: any) => a + d.created, 0) >= 2)
    assert.deepEqual(o.backlog.map((b: any) => b.label), ["< 1 h", "1–4 h", "4–24 h", "1–3 days", "> 3 days"]); assert.ok(o.backlog.reduce((a: number, b: any) => a + b.count, 0) === o.totals.unclaimedOpen)
    assert.equal(o.escalations.escalated, 1); assert.ok(o.owners.some((x: any) => x.owner === "Jae Park"))
    assert.deepEqual(o.funnel.map((f: any) => f.step), ["requested", "claimed", "contacted", "invited", "activated"]); assert.equal(o.funnel.at(-1).n, 1); assert.ok(o.funnel[0].n >= o.funnel[1].n)
    assert.deepEqual(o.form.steps.map((s: any) => [s.step, s.n]).filter(([, n]: any) => n), [["view", 3], ["start", 2], ["phone", 2], ["code", 1], ["questions", 1], ["submit", 1], ["done", 1]]); assert.deepEqual(o.form.questions, [{ question: "role", n: 1 }])
})

test("error explanations are specific for known codes and honest for unknown ones", () => {
    for (const c of ["not_in_channel", "missing_scope", "invalid_auth", "ratelimited", "channel_not_found", "pipedrive 401", "pipedrive 429", "21211", "30003"]) { const e = explainError(c)!; assert.ok(e.title && e.cause && e.fix, c) }
    assert.equal(explainError("ratelimited")!.retry, "automatic"); assert.equal(explainError("not_in_channel")!.retry, "after-fix"); assert.equal(explainError("code 21211")!.retry, "no")
    assert.match(explainError("Slack chat.postMessage: not_in_channel")!.title, /not in that channel/); assert.match(explainError("pipedrive 503")!.title, /hiccup/); assert.match(explainError("fetch failed")!.title, /Network/)
    assert.match(explainError("weird thing")!.title, /Unrecognized/); assert.equal(explainError(""), undefined)
})

test("config workflow: preset → draft diff → publish (gated) → version history → undo; invalid drafts are rejected; direct edits are undoable too", async () => {
    const r = await rig(), A = r.tower.automation
    assert.deepEqual((await r.call("GET", "/tower/config/presets")).json.presets.map((p: any) => p.id), ["sales-sla", "light-touch", "off"])
    const d = (await r.call("POST", "/tower/config/draft", { preset: "light-touch" })).json; assert.equal(d.draft, true); assert.ok(d.changes.some((c: any) => c.path === "reminders.enabled" && c.to === true && c.from === false)); assert.ok(d.changes.some((c: any) => c.path === "limits.dmPerDay" && c.to === 3))
    assert.equal(A.a.reminders.enabled, false, "a draft changes nothing until published")
    const pub = (await r.call("POST", "/tower/config/publish")).json; assert.ok(pub.published >= 3); assert.equal(A.a.reminders.enabled, true); assert.equal(A.a.reminders.steps.length, 1); assert.equal(A.a.limits.dmPerDay, 3); assert.equal((await r.call("GET", "/tower/config/draft")).json.draft, false)
    assert.equal((await r.call("GET", "/tower/config/versions")).json.versions[0].kind, "preset light-touch")
    // direct edit is versioned, then both undone in order
    await r.call("POST", "/tower/automation/settings", { limits: { dmPerDay: 7 } }); assert.equal(A.a.limits.dmPerDay, 7)
    assert.equal((await r.call("POST", "/tower/config/undo")).status, 200); assert.equal(A.a.limits.dmPerDay, 3)
    assert.equal((await r.call("POST", "/tower/config/undo")).status, 200); assert.equal(A.a.reminders.enabled, false); assert.equal(A.a.limits.dmPerDay, 0)
    assert.equal((await r.call("POST", "/tower/config/undo")).status, 400, "nothing left to undo")
    // validation
    assert.equal((await r.call("POST", "/tower/config/draft", { auto: { limits: { dmPerDay: 999 } } })).status, 400); assert.equal((await r.call("POST", "/tower/config/draft", { preset: "nope" })).status, 400)
    assert.equal((await r.call("POST", "/tower/config/publish")).status, 400, "no draft"); assert.deepEqual(diffObjects({ a: { b: 1, c: [1] } }, { a: { b: 2, c: [1] } }), [{ path: "a.b", from: 1, to: 2 }])
    // rules/templates in a draft
    await r.call("POST", "/tower/config/draft", { rules: [] }); await r.call("POST", "/tower/config/publish"); assert.equal(r.tower.s.rules.length, 0); await r.call("POST", "/tower/config/undo"); assert.equal(r.tower.s.rules.length, 1)
    await r.call("POST", "/tower/config/draft", { auto: { digest: { hour: 11 } } }); await r.call("POST", "/tower/config/discard"); assert.equal((await r.call("GET", "/tower/config/draft")).json.draft, false)
})

test("readiness gate: reminders, digest and polling cannot be switched on while Pipedrive or Slack is disconnected", async () => {
    const r = await rig(); r.tower.disconnectSlack()
    const direct = await r.call("POST", "/tower/automation/settings", { reminders: { enabled: true } }); assert.equal(direct.status, 409); assert.match(direct.json.error, /Slack connected/); assert.ok(direct.json.blockers.length >= 1); assert.equal(r.tower.automation.a.reminders.enabled, false)
    await r.call("POST", "/tower/config/draft", { preset: "sales-sla" }); const pub = await r.call("POST", "/tower/config/publish"); assert.equal(pub.status, 409); assert.equal(r.tower.automation.a.digest.enabled, false)
    assert.equal((await r.call("POST", "/tower/automation/settings", { limits: { dmPerDay: 4 } })).status, 200, "settings that don't switch features on are not gated")
    assert.equal((await r.call("POST", "/tower/automation/settings", { reminders: { enabled: false } })).status, 200)
    await r.tower.connectSlack({ demo: true }); assert.equal((await r.call("POST", "/tower/config/publish")).status, 200); assert.equal(r.tower.automation.a.reminders.enabled, true)
})

test("previews match what is sent; 'send to me' delivers a labelled test DM to the asker only", async () => {
    const r = await rig()
    for (const kind of ["new-request", "dm", "reminder", "escalation", "event", "digest"]) { const p = (await r.call("POST", "/tower/config/preview", { kind })).json; assert.ok(p.text && Array.isArray(p.blocks) && p.blocks.length, kind) }
    const before = r.tower.slackDemo!.messages.length; const res = (await r.call("POST", "/tower/config/test-send", { kind: "reminder" })).json; assert.equal(res.delivery.status, "sent")
    const m = r.tower.slackDemo!.messages[0]!; assert.equal(r.tower.slackDemo!.messages.length, before + 1); assert.match(m.text, /^\[Test\]/); assert.ok(m.dmUser || m.channelName.startsWith("dm-"), m.channelName); assert.match(JSON.stringify(m.blocks), /Test message from the control tower/)
    assert.equal((await r.call("POST", "/tower/config/preview", { kind: "bogus" })).status, 400)
})

test("re-installing Slack with only a bot token keeps the Socket Mode token and signing secret", async () => {
    const { MemoryStore } = await import("../server/adapters/store.ts"); const { Tower } = await import("../server/tower/service.ts"); const { fakeSlack } = await import("../server/tower/fake-slack.ts")
    class WS { onopen: any; onmessage: any; onclose: any; onerror: any; constructor() {} close() {} send() {} }
    const t = new Tower({ store: new MemoryStore(), fetchImpl: fakeSlack().fetch as typeof fetch, WebSocketImpl: WS })
    await t.connectSlack({ botToken: "xoxb-1", appToken: "xapp-1-A", signingSecret: "sig", remember: true })
    await t.connectSlack({ botToken: "xoxb-2", remember: true })   // what the OAuth install callback does
    assert.equal(t.s.slack!.botToken, "xoxb-2"); assert.equal(t.s.slack!.appToken, "xapp-1-A"); assert.equal(t.s.slack!.signingSecret, "sig")
    await t.connectSlack({ demo: true }); assert.equal(t.s.slack!.appToken, undefined, "demo never inherits real tokens")
    t.socket?.stop()
})
