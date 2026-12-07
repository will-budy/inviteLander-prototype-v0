import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryStore } from "../server/adapters/store.ts"
import { Runtime } from "../server/worker.ts"
import { SlackError } from "../server/tower/slack.ts"
import { Tower } from "../server/tower/service.ts"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { businessMinutes, defaultAuto, dueAt, inBusinessHours, inQuiet, resolveRoute, settingsSchema } from "../server/tower/automation.ts"
import type { InviteRequest } from "../server/types.ts"

const HOURS = defaultAuto().reminders.hours   // Mon-Fri 09-18 America/Los_Angeles
const MON_10_PT = Date.parse("2026-12-07T18:00:00Z")   // Monday 10:00 PST

async function rig() {
    const tower = new Tower({ store: new MemoryStore() })
    await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true })
    const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    let clock = MON_10_PT; tower.now = () => clock
    const advance = (min: number) => { clock += min * 60_000 }
    const crm = tower.dynamicCrm(undefined as never)
    const req = async (name: string, email: string): Promise<{ r: InviteRequest; crm: { id: string; url?: string } }> => {
        const r: InviteRequest = { id: crypto.randomUUID(), key: `email:${email}`, verified: true, createdAt: new Date(clock).toISOString(), updatedAt: new Date(clock).toISOString(), source: { questionSet: "senior-living" }, answers: { firstName: name, lastName: "Test", email, phone: "", organization: "Acme", metBefore: "no", orgType: ["operator"] } as never }
        const ref = await crm.createLead(r); return { r, crm: ref }
    }
    return { tower, ch, advance, req, slack: tower.slackDemo!, pd: tower.pdDemo! }
}

test("business hours: weekday window in the team time zone", () => {
    assert.equal(inBusinessHours(MON_10_PT, HOURS), true)
    assert.equal(inBusinessHours(Date.parse("2026-12-06T18:00:00Z"), HOURS), false)    // Sunday
    assert.equal(inBusinessHours(Date.parse("2026-12-08T04:00:00Z"), HOURS), false)    // Monday 20:00 PST
    // Friday 17:00 PST -> Monday 10:00 PST = 1h Friday + 1h Monday of business time
    assert.equal(businessMinutes(Date.parse("2026-12-05T01:00:00Z"), MON_10_PT, HOURS), 60 + 60)
})

test("routing: @here + owner mention + owner DM by default; unmatched owner falls back to channel", async () => {
    const r = await resolveRoute({ channel: "C1" }, 1, async (id) => (id === 1 ? "U_WILL" : undefined))
    assert.equal(r.mentionText, "<!here> <@U_WILL>"); assert.equal(r.dm, "U_WILL"); assert.equal(r.channel, "C1")
    const none = await resolveRoute({ channel: "C1" }, 9, async () => undefined)
    assert.equal(none.mentionText, "<!here>"); assert.equal(none.dm, undefined); assert.match(none.notes[0]!, /no matching Slack user/)
    const skip = await resolveRoute({ channel: "C1", routing: { here: "none", mentionOwner: true, dmOwner: true, fallback: "skip", ownerChannels: {} } }, 9, async () => undefined)
    assert.equal(skip.skip, true)
    const oc = await resolveRoute({ channel: "C1", routing: { here: "none", mentionOwner: false, dmOwner: false, fallback: "channel", ownerChannels: { "1": "C_OWN" } } }, 1, async () => "U_WILL")
    assert.equal(oc.channel, "C_OWN")
})

test("new lead posts to the channel with @here and the owner mention, and DMs the owner", async () => {
    const { tower, req, slack } = await rig()
    const { r, crm } = await req("Ann", "ann@x.org")
    const out = await tower.onRequest(r, crm, "new")
    assert.deepEqual(out.map((d) => d.purpose), ["channel", "dm"]); assert.ok(out.every((d) => d.status === "sent"))
    const [dm, post] = slack.messages.slice(0, 2)   // newest first
    assert.match(post!.text, /^<!here> <@U_WILL> /); assert.equal(dm!.dmUser, "U_WILL")
    assert.match(JSON.stringify(dm!.blocks), /tower_claim/)
})

test("repeat submission replies in the original thread once per 24h", async () => {
    const { tower, req, advance, slack } = await rig()
    const { r, crm } = await req("Bo", "bo@x.org"); const first = await tower.onRequest(r, crm, "new")
    const again = await tower.onRequest(r, crm, "updated")
    assert.equal(again.length, 1); assert.equal(again[0]!.purpose, "repeat"); assert.equal(again[0]!.threadTs, first[0]!.ts)
    assert.equal(slack.messages[0]!.thread_ts, first[0]!.ts)
    assert.deepEqual(await tower.onRequest(r, crm, "updated"), [])           // throttled
    advance(25 * 60); assert.equal((await tower.onRequest(r, crm, "updated")).length, 1)   // next day
})

test("reminders: thread at 30 business min, DM at 120, escalation to the placeholder at 1440; claim stops them", async () => {
    const { tower, req, advance, slack } = await rig()
    tower.automation.a.reminders.enabled = true; tower.automation.a.reminders.businessOnly = false
    const { r, crm } = await req("Cy", "cy@x.org"); await tower.onRequest(r, crm, "new")
    assert.equal((await tower.automation.remindTick()).length, 0)
    advance(31); const t1 = await tower.automation.remindTick()
    assert.equal(t1.length, 1); assert.ok(t1[0]!.threadTs); assert.match(slack.messages[0]!.text, /Reminder: .* still unclaimed/)
    assert.equal((await tower.automation.remindTick()).length, 0)               // not repeated
    advance(90); const t2 = await tower.automation.remindTick()
    assert.equal(t2[0]!.purpose, "reminder"); assert.equal(slack.messages[0]!.dmUser, "U_WILL")
    advance(1320); const t3 = await tower.automation.remindTick()
    const esc = t3.at(-1)!; assert.match(esc.title, /escalate/)
    assert.match(slack.messages[0]!.text, /U_JEFE/)                           // el-jefe resolves to the fake Slack user
    // a second lead gets claimed -> no reminders
    const b = await req("Di", "di@x.org"); await tower.onRequest(b.r, b.crm, "new")
    const parent = tower.s.deliveries.find((d) => d.leadId === b.crm.id && d.purpose === "channel")!
    await tower.simulateClick(parent.id, "tower_claim", "U_WILL"); advance(60 * 30)
    assert.equal((await tower.automation.remindTick()).filter((d) => d.leadId === b.crm.id).length, 0)
})

test("reminders: snooze pauses and ack stops", async () => {
    const { tower, req, advance } = await rig()
    tower.automation.a.reminders.enabled = true; tower.automation.a.reminders.businessOnly = false
    const a = await req("Ed", "ed@x.org"); await tower.onRequest(a.r, a.crm, "new")
    const d = tower.s.deliveries.find((x) => x.leadId === a.crm.id && x.purpose === "channel")!
    await tower.simulateClick(d.id, "tower_snooze"); advance(60)
    assert.equal((await tower.automation.remindTick()).length, 0)
    advance(100); assert.equal((await tower.automation.remindTick()).length, 1)
    await tower.simulateClick(d.id, "tower_ack"); advance(3000)
    assert.equal((await tower.automation.remindTick()).length, 0)
})

test("digest lists open and unclaimed leads and is sent once per day", async () => {
    const { tower, req } = await rig()
    const a = await req("Fo", "fo@x.org"); await tower.onRequest(a.r, a.crm, "new")
    const prev = await tower.automation.digestRun({ preview: true }); assert.match(prev.text, /unclaimed/)
    tower.automation.a.digest.enabled = true
    const sent = await tower.automation.digestRun(); assert.equal(sent.delivery?.status, "sent")
    assert.equal((await tower.automation.digestRun()).skipped, "already sent today")
})

test("polling: baseline then events; the tower's own writes are not echoed back", async () => {
    const { tower, req, pd } = await rig()
    tower.now = () => Date.now()                                                 // the fake Pipedrive stamps real time
    tower.automation.a.events.rules = [{ id: "r", name: "owner changes", enabled: true, kinds: ["lead.owner_changed", "lead.archived"], channel: (await tower.channels())[0]!.id, channelName: "x", mentionOwner: true, dmOwner: false, thread: false }]
    const a = await req("Gi", "gi@x.org"); await tower.onRequest(a.r, a.crm, "new")
    assert.equal((await tower.automation.poll()).baseline, true)
    await tower.act("assign", [a.crm.id], { ownerId: 2 })                         // our own write
    assert.equal((await tower.automation.poll()).events, 1)
    assert.ok(tower.automation.eventLog[0]!.note?.includes("echo"))
    assert.equal(tower.s.deliveries.filter((d) => d.purpose === "pipedrive").length, 0)
    await pd.fetch(`https://demo.pipedrive.com/api/v1/leads/${a.crm.id}`, { method: "PATCH", headers: { "x-api-token": "demo-token", "content-type": "application/json" }, body: JSON.stringify({ owner_id: 3 }) })
    await tower.automation.poll()
    const ev = tower.s.deliveries.find((d) => d.purpose === "pipedrive")
    assert.ok(ev, "external owner change is announced"); assert.equal(ev!.status, "sent")
})

test("webhook receiver: auth, parse, dispatch, dedupe, ignore untracked", async () => {
    const { tower, req, ch } = await rig()
    const A = tower.automation, w = A.a.events.webhook
    w.enabled = true; w.user = "tower"; w.password = "pw"
    A.a.events.rules = [{ id: "r", name: "archive", enabled: true, kinds: ["lead.archived", "lead.created"], channel: ch.id, channelName: ch.name, mentionOwner: true, dmOwner: false, thread: false }]
    const basic = "Basic " + Buffer.from("tower:pw").toString("base64")
    const a = await req("Hu", "hu@x.org"); await tower.onRequest(a.r, a.crm, "new")
    const meta = (id: string, action = "change", entity = "lead") => ({ action, entity, id, timestamp: "2026-12-07T10:00:00Z", version: "2.0", webhook_id: 1, company_id: 1, user_id: 1, attempt: 1 })
    const payload = { meta: meta("evt-1"), data: { id: a.crm.id, title: "Senior Living inquiry · Hu Test", owner_id: 1, is_archived: true }, previous: { is_archived: false } }
    assert.equal((await A.receiveWebhook(undefined, payload)).status, 401)
    assert.equal((await A.receiveWebhook("Basic " + Buffer.from("tower:no").toString("base64"), payload)).status, 401)
    assert.equal((await A.receiveWebhook(basic, { nope: 1 })).status, 400)
    const ok = await A.receiveWebhook(basic, payload); assert.deepEqual(ok, { status: 200, body: { ok: true, delivered: 1 } })
    assert.equal((await A.receiveWebhook(basic, payload)).body.delivered, 0)   // retry with same meta.id: deduped (still 200)
    assert.equal(A.eventLog[0]!.note, "duplicate (already handled)")
    const ign = await A.receiveWebhook(basic, { meta: meta("evt-2", "change", "person"), data: { id: 5 }, previous: { name: "x" } })
    assert.equal(ign.body.ignored, true)
    w.enabled = false; assert.equal((await A.receiveWebhook(basic, payload)).status, 404)
})

/* ---------- hardening (audit) ---------- */
test("business-time math is fast and consistent: 300 leads x 20 days well under a second; dueAt inverts businessMinutes; quiet hours wrap midnight", () => {
    const t0 = performance.now(); for (let i = 0; i < 300; i++) businessMinutes(MON_10_PT - 20 * 86_400_000 - i * 60_000, MON_10_PT, HOURS)
    assert.ok(performance.now() - t0 < 500, `took ${Math.round(performance.now() - t0)}ms`)
    const created = Date.parse("2026-12-04T23:00:00Z")   // Friday 15:00 PST
    const due = dueAt(created, 300, HOURS, true)           // 5 business hours: 3h Friday + 2h Monday -> Monday 11:00 PST
    assert.ok(Math.abs(due - Date.parse("2026-12-07T19:00:00Z")) < 60_000, new Date(due).toISOString())
    assert.ok(businessMinutes(created, due, HOURS) >= 300 && businessMinutes(created, due - 120_000, HOURS) < 300)
    assert.equal(dueAt(created, 45, HOURS, false), created + 45 * 60_000)
    const q = { start: 20, end: 8 }
    assert.equal(inQuiet(Date.parse("2026-12-08T05:00:00Z"), "America/Los_Angeles", q), true)    // 21:00 PST
    assert.equal(inQuiet(MON_10_PT, "America/Los_Angeles", q), false)
})

test("the webhook password only reaches disk when 'remember' is on", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "tower-")), "t.json")
    const mk = async (remember: boolean) => { const t = new Tower({ store: new MemoryStore(), file }); await t.connectPipedrive({ demo: true, remember }); await t.connectSlack({ demo: true, remember }); await t.automation.webhookCreate("https://x.example/api/webhooks/pipedrive"); return t }
    await mk(false); assert.doesNotMatch(readFileSync(file, "utf8"), /"password"/)
    const t2 = await mk(true); assert.match(readFileSync(file, "utf8"), /"password"/); assert.ok(t2.automation.a.events.webhook.enabled)
})

test("webhook registration is all-or-nothing and re-registering keeps the password", async () => {
    const { tower, pd } = await rig(); const A = tower.automation
    const inner = (tower.pd as any).fetchImpl as typeof fetch; let posts = 0
    ;(tower.pd as any).fetchImpl = (async (u: string, init: RequestInit = {}) => { if (String(u).endsWith("/api/v1/webhooks") && init.method === "POST" && ++posts === 3) return new Response(JSON.stringify({ success: false, error: "boom" }), { status: 500 }); return inner(u, init) }) as typeof fetch
    await assert.rejects(() => A.webhookCreate("https://x.example/hook"))
    assert.equal(pd.db.webhooks.length, 0, "created subscriptions were rolled back"); assert.equal(A.a.events.webhook.enabled, false)
    ;(tower.pd as any).fetchImpl = inner
    const one = await A.webhookCreate("https://x.example/hook"); const pw = A.a.events.webhook.password
    await A.webhookCreate("https://y.example/hook")
    assert.equal(pd.db.webhooks.length, 3); assert.equal(A.a.events.webhook.password, pw); assert.ok(one.ids.length === 3)
})

test("reminders: a transient send failure is handed to the outbox (retried with backoff); a permanent one is retried on the next ticks, three times", async () => {
    const { tower, req, advance } = await rig(); const A = tower.automation
    A.a.reminders.enabled = true; A.a.reminders.businessOnly = false
    const rt = new Runtime({ db: tower.db, store: new MemoryStore(), crm: tower.dynamicCrm(undefined as never), notifier: { newRequest: async () => undefined, requestUpdated: async () => undefined }, tower, now: () => tower.now() })
    const { r, crm } = await req("Ja", "ja@x.org"); await tower.onRequest(r, crm, "new")
    advance(31); const real = tower.slack!.post.bind(tower.slack!); let mode: "boom" | "perm" | "ok" = "boom"
    tower.slack!.post = (async (...a: Parameters<typeof real>) => { if (mode === "boom") throw new Error("socket hang up"); if (mode === "perm") throw new SlackError("chat.postMessage", "channel_not_found"); return real(...a) }) as typeof real
    const first = await A.remindTick(); assert.equal(first[0]!.status, "queued"); assert.deepEqual(A.a.remind[crm.id]!.sent, [0], "the outbox owns the retry now")
    mode = "ok"; advance(2); const ran = await rt.worker.runOnce(); assert.equal(ran.done, 1); assert.equal(tower.s.deliveries.find((d) => d.id === first[0]!.id)!.status, "sent")
    // permanent failure: three attempts then it stops trying
    const b = await req("Jo", "jo@x.org"); await tower.onRequest(b.r, b.crm, "new"); advance(31); mode = "perm"
    for (let i = 0; i < 5; i++) await A.remindTick()
    assert.deepEqual(A.a.remind[b.crm.id]!.sent, [0]); assert.equal(A.a.remind[b.crm.id]!.tries!["0"], 3)
})

test("reminders: one stream per lead even with several channel posts; ticks never overlap", async () => {
    const { tower, req, advance, slack } = await rig(); const A = tower.automation
    A.a.reminders.enabled = true; A.a.reminders.businessOnly = false
    const { r, crm } = await req("Ki", "ki@x.org"); await tower.onRequest(r, crm, "new")
    tower.s.rules[0]!.repeat = "message"; await tower.onRequest(r, crm, "updated")      // a second channel post for the same lead
    advance(31); assert.equal((await A.remindTick()).length, 1)
    let running = 0, max = 0; const orig = A.remindTick.bind(A); (A as any).lastRemind = 0
    ;(A as any).remindTick = async () => { running++; max = Math.max(max, running); await new Promise((x) => setTimeout(x, 20)); running--; return [] }
    await Promise.all([A.tick(), A.tick(), A.tick()]); assert.equal(max, 1); void orig; void slack
})

test("settings are validated: unknown keys, bad time zone, inverted hours, bad steps", () => {
    const ok = settingsSchema.safeParse({ reminders: { hours: { tz: "Europe/Paris", start: 8, end: 17 }, steps: [{ afterMin: 10, action: "dm" }] }, limits: { dmPerDay: 3 } }); assert.equal(ok.success, true)
    for (const bad of [{ reminders: { hours: { tz: "Mars/Olympus" } } }, { reminders: { steps: [] } }, { reminders: { steps: [{ afterMin: 0, action: "thread" }] } }, { nope: 1 }, { events: { rules: [{ id: "x", kinds: ["lead.exploded"] }] } }, { limits: { dmPerDay: -1 } }]) assert.equal(settingsSchema.safeParse(bad).success, false, JSON.stringify(bad))
    const a = new Tower({ store: new MemoryStore() }).automation
    assert.throws(() => a.applySettings({ reminders: { hours: { start: 18, end: 9 } } }), /start must be before end/)
    assert.throws(() => a.applySettings({ reminders: { hours: { tz: "Mars/Olympus" } } }), /time zone/)
    assert.equal(a.applySettings({ reminders: { snoozeMin: 30 } }).reminders.snoozeMin, 30)
})

test("claim: a different owner is never overwritten; reminder buttons are removed once claimed; ack only clears reminders", async () => {
    const { tower, req, advance, slack, pd } = await rig(); const A = tower.automation
    A.a.reminders.enabled = true; A.a.reminders.businessOnly = false
    const { r, crm } = await req("Lu", "lu@x.org"); await tower.onRequest(r, crm, "new"); advance(31); await A.remindTick()
    const reminder = () => tower.s.deliveries.find((d) => d.purpose === "reminder")!
    assert.match(JSON.stringify(slack.messages.find((m) => m.ts === reminder().ts)!.blocks), /tower_claim/)
    const parent = tower.s.deliveries.find((d) => d.leadId === crm.id && d.purpose === "channel")!
    await tower.simulateClick(reminder().id, "tower_ack")
    assert.doesNotMatch(JSON.stringify(slack.messages.find((m) => m.ts === reminder().ts)!.blocks), /tower_claim/)
    assert.match(JSON.stringify(slack.messages.find((m) => m.ts === parent.ts)!.blocks), /tower_claim/, "the channel post keeps its Claim button")
    // someone else owns it in Pipedrive: a click from another user must be refused
    pd.db.leads.find((l: any) => String(l.id) === crm.id)!.owner_id = 3
    await tower.simulateClick(parent.id, "tower_claim", "U_JAE")
    assert.equal(pd.db.leads.find((l: any) => String(l.id) === crm.id)!.owner_id, 3)
    assert.ok(slack.ephemerals.some((e) => /Already claimed by Sam Rivera/.test(e.text)))
})

test("polling state survives a restart (no re-baseline)", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "tower-")), "t.json")
    const a = new Tower({ store: new MemoryStore(), file }); await a.connectPipedrive({ demo: true }); await a.connectSlack({ demo: true })
    a.now = () => Date.now(); assert.equal((await a.automation.poll()).baseline, true)
    const b = new Tower({ store: new MemoryStore(), file }); await b.connectPipedrive({ demo: true }); await b.connectSlack({ demo: true })
    assert.equal((await b.automation.poll()).baseline, false)
})

test("DMs: held during quiet hours then flushed; per-person daily cap skips with an explanation", async () => {
    const { tower, req, advance, slack } = await rig(); const A = tower.automation
    tower.s.rules[0]!.routing = { here: "here", mentionOwner: true, dmOwner: true, fallback: "channel", ownerChannels: {}, quiet: { start: 9, end: 18 } }   // it is 10:00 on the manual clock
    const a = await req("Mo", "mo@x.org"); const out = await tower.onRequest(a.r, a.crm, "new")
    assert.deepEqual(out.map((d) => d.purpose), ["channel"]); assert.equal(A.a.queue.length, 1); assert.equal(slack.messages.filter((m) => m.dmUser).length, 0)
    await A.tick(); assert.equal(A.a.queue.length, 1, "still quiet")
    advance(9 * 60); await A.tick(); assert.equal(A.a.queue.length, 0); assert.equal(slack.messages.filter((m) => m.dmUser).length, 1)
    tower.s.rules[0]!.routing = undefined; A.a.limits.dmPerDay = 1
    const b = await req("No", "no@x.org"); const o2 = await tower.onRequest(b.r, b.crm, "new")
    assert.deepEqual(o2.map((d) => d.purpose), ["channel"]); assert.match(tower.s.deliveries.find((d) => d.channelName === "(not sent)")!.error!, /daily cap/)
})

test("webhook scope: deals and notes outside our leads are ignored unless the rule opts in", async () => {
    const { tower, req, ch } = await rig(); const A = tower.automation, w = A.a.events.webhook
    w.enabled = true; w.user = "tower"; w.password = "pw"; const basic = "Basic " + Buffer.from("tower:pw").toString("base64")
    const rule = { id: "r", name: "deals", enabled: true, kinds: ["deal.created", "note.created"], channel: ch.id, channelName: ch.name, mentionOwner: false, dmOwner: false, thread: false } as any
    A.a.events.rules = [rule]
    const a = await req("Ny", "ny@x.org"); await tower.onRequest(a.r, a.crm, "new")
    const meta = (id: string, entity: string) => ({ action: "create", entity, id, timestamp: "2026-12-07T10:00:00Z", version: "2.0", webhook_id: 1, company_id: 1, user_id: 1, attempt: 1 })
    const post = (id: string, entity: string, data: any) => A.receiveWebhook(basic, { meta: meta(id, entity), data, previous: null }).then((x) => x.body.delivered)
    assert.equal(await post("d1", "deal", { id: 5, title: "Someone else's big deal" }), 0)
    assert.equal(await post("d2", "deal", { id: 6, title: "Senior Living inquiry · Converted" }), 1)
    assert.equal(await post("n1", "note", { id: 7, lead_id: "unknown", content: "x" }), 0)
    assert.equal(await post("n2", "note", { id: 8, lead_id: a.crm.id, content: "x" }), 1)
    rule.scope = "all"; assert.equal(await post("d3", "deal", { id: 9, title: "Someone else's big deal" }), 1)
})

test("explain: dry run says why a rule would not post, who is pinged and when reminders are due; readiness flags the placeholder", async () => {
    const { tower, req } = await rig(); const A = tower.automation
    tower.s.rules.push({ ...tower.s.rules[0]!, id: "v", name: "verified only", verifiedOnly: true, events: ["updated"] })
    const { r, crm } = await req("Pa", "pa@x.org"); await tower.onRequest(r, crm, "new")
    const d = await A.dryRun(crm.id)
    assert.equal(d.rules[0]!.wouldPost, true); assert.match(d.rules[0]!.ping, /<!here> <@U_WILL>/); assert.equal(d.rules[0]!.dm?.to, "Will Olson")
    assert.equal(d.rules[1]!.wouldPost, false); assert.match(d.rules[1]!.reasons.join(";"), /does not listen for new/)
    assert.equal(d.reminders.steps.length, 3)
    const ready = await A.readiness(); const esc = ready.find((x) => x.id === "escalation")!
    assert.equal(esc.status, "ok", "el-jefe exists in the demo workspace")
    A.a.reminders.escalation.target = "someone-unknown"; assert.equal((await A.readiness()).find((x) => x.id === "escalation")!.status, "warn")
    assert.ok(ready.find((x) => x.id === "people")!.detail.includes("matched"))
})

test("webhook URL check: refuses http and private hosts, recognises our receiver", async () => {
    const { tower } = await rig(); const A = tower.automation
    await assert.rejects(() => A.webhookCheck("http://x.example/h"), /https/); await assert.rejects(() => A.webhookCheck("https://192.168.1.4/h"), /private/); await assert.rejects(() => A.webhookCheck("https://localhost/h"), /private/)
    ;(tower as any).fetchImpl = () => (async () => new Response(JSON.stringify({ error: "bad credentials" }), { status: 401 })) as unknown as typeof fetch
    assert.equal((await A.webhookCheck("https://t.example/api/webhooks/pipedrive")).reachable, true)
    ;(tower as any).fetchImpl = () => (async () => new Response("<html>", { status: 502 })) as unknown as typeof fetch
    assert.equal((await A.webhookCheck("https://t.example/api/webhooks/pipedrive")).reachable, false)
})
