import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryStore } from "../server/adapters/store.ts"
import { Tower } from "../server/tower/service.ts"
import { businessMinutes, defaultAuto, inBusinessHours, resolveRoute } from "../server/tower/automation.ts"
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
