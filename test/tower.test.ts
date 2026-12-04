import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { createApp, type Deps } from "../server/app.ts"
import { FAKE_CODE, Outbox, fakeCrm, fakeNotifier, fakeSms } from "../server/adapters/fake.ts"
import { MemoryStore } from "../server/adapters/store.ts"
import { endpointInfo } from "../server/tower/pipedrive.ts"
import { SocketRunner } from "../server/tower/socket.ts"
import { Tower } from "../server/tower/service.ts"
import { SlackClient, SlackError } from "../server/tower/slack.ts"
import { buildMessage, defaultTemplates, sampleData } from "../server/tower/messages.ts"

/* The tower is exercised against in-memory Pipedrive and Slack fakes, and every request it makes is checked against the
   endpoint indexes distilled from the providers' own docs (docs/pipedrive/index, docs/slack/index). */

const PD: { method: string; path: string; params: { name: string }[]; body: null | { required: string[]; properties: Record<string, unknown> } }[] = JSON.parse(readFileSync(new URL("../docs/pipedrive/index/endpoints.json", import.meta.url), "utf8")).endpoints
const SL: { method: string; http: string; contentTypes: string[]; required: string[]; botScopes: string[] }[] = JSON.parse(readFileSync(new URL("../docs/slack/index/methods.json", import.meta.url), "utf8")).methods
const norm = (p: string) => p.replace(/\/\d+(?=\/|$)/g, "/{id}").replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}(?=\/|$)/g, "/{id}")

/** Wrap a fetch so every call is validated against the docs index. `customKeys` = account-specific custom-field keys allowed on lead bodies. */
function checked(inner: typeof fetch, bag: { pd: string[]; slack: string[]; customKeys: Set<string> }) {
    return (async (url: string, init: RequestInit = {}) => {
        const u = new URL(String(url))
        if (u.hostname.endsWith("pipedrive.com")) {
            const method = String(init.method ?? "GET"), ep = PD.find((e) => e.method === method && e.path === norm(u.pathname))
            if (!ep) bag.pd.push(`undocumented ${method} ${u.pathname}`)
            else {
                for (const k of u.searchParams.keys()) if (!ep.params.some((p) => p.name === k)) bag.pd.push(`${method} ${u.pathname}: query "${k}" not documented`)
                const body = init.body ? JSON.parse(String(init.body)) : {}
                for (const k of ep.body?.required ?? []) if (!(k in body)) bag.pd.push(`${method} ${u.pathname}: missing required "${k}"`)
                for (const k of Object.keys(body)) if (ep.body && !(k in ep.body.properties) && !bag.customKeys.has(k)) bag.pd.push(`${method} ${u.pathname}: body "${k}" not documented`)
            }
        } else if (u.hostname === "slack.com") {
            const name = u.pathname.replace("/api/", ""), m = SL.find((x) => x.method === name)
            if (!m) bag.slack.push(`undocumented slack method ${name}`)
            else {
                const verb = String(init.method ?? "GET")
                if (verb !== m.http) bag.slack.push(`${name}: verb ${verb} should be ${m.http}`)
                const args = verb === "GET" ? Object.fromEntries(u.searchParams) : init.body ? JSON.parse(String(init.body)) : {}
                if (verb === "POST" && init.body && !m.contentTypes.includes("application/json")) bag.slack.push(`${name}: JSON body not an accepted content type`)
                for (const r of m.required) if (!(r in args) && !["token"].includes(r)) bag.slack.push(`${name}: missing required arg ${r}`)
            }
        }
        return inner(url, init)
    }) as unknown as typeof fetch
}

async function rig(opts: { checkedFetch?: boolean } = {}) {
    const store = new MemoryStore(), outbox = new Outbox()
    const bag = { pd: [] as string[], slack: [] as string[], customKeys: new Set<string>() }
    const tower = new Tower({ store })
    await tower.connectPipedrive({ demo: true })
    await tower.connectSlack({ demo: true })
    // route all further traffic through the checker (demo fakes sit inside)
    const pdFetch = checked(tower.pdDemo!.fetch, bag), slFetch = checked(tower.slackDemo!.fetch, bag)
    ;(tower.pd as any).fetchImpl = pdFetch; (tower.slack as any).fetchImpl = slFetch
    for (const k of Object.values(tower.s.mapping!.fieldKeys)) bag.customKeys.add(k)
    const deps: Deps = { sms: fakeSms(outbox), crm: tower.dynamicCrm(fakeCrm(outbox)), notifier: fakeNotifier(outbox), tower, store, secret: "s", allowedOrigins: ["http://localhost:5273"], modes: { sms: "fake", crm: "fake", notify: "fake" }, outbox, devRoutes: true }
    const app = createApp(deps)
    const call = async (path: string, body?: unknown, headers: Record<string, string> = {}) => {
        const res = await app.request("/api" + path, body === undefined ? { headers } : { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) })
        return { status: res.status, json: (await res.json().catch(() => ({}))) as any }
    }
    return { tower, store, bag, call, app }
}
const senior = { firstName: "Sam", lastName: "Lee", email: "Sam@Acme.org", phone: "", organization: "Acme Senior Living", metBefore: "event", orgType: ["operator", "vendor"] }

test("setup creates our labels and one custom field per form field, and is idempotent", async () => {
    const { tower, bag } = await rig()
    const first = tower.s.mapping!
    assert.equal(Object.keys(first.labelIds).length, 3)
    assert.ok(Object.keys(first.fieldKeys).length > 15)
    assert.ok(Object.values(first.fieldKeys).every((k) => /^[0-9a-f]{40}$/.test(k)))
    const again = await tower.setup()
    assert.deepEqual(again, { labels: [], fields: [] })
    assert.deepEqual(tower.s.mapping!.fieldKeys, first.fieldKeys)
    assert.deepEqual(bag.pd, [])
})

test("requests table: demo leads read back with person, owner, track, labels and answers from Pipedrive custom fields", async () => {
    const { tower, bag } = await rig()
    const { rows, columns } = await tower.requests()
    assert.equal(rows.length, 4)
    const ada = rows.find((r) => r.person.name === "Ada Lovelace")!
    assert.equal(ada.track, "invite"); assert.equal(ada.person.email, "ada@analytical.co"); assert.equal(ada.person.phone, "+14155550123")
    assert.equal(ada.answerSource, "pipedrive"); assert.equal(ada.answers.role, "Founder / CEO"); assert.ok(ada.labels.includes("Budy · Invite"))
    const sam = rows.find((r) => r.person.name === "Sam Lee")!
    assert.equal(sam.track, "senior-living"); assert.equal(sam.unverified, true); assert.ok(sam.labels.includes("Budy · Unverified"))
    assert.equal(sam.answers.organization, "Acme Senior Living")
    assert.ok(columns.some((c) => c.id === "role") && columns.some((c) => c.id === "organization"))
    assert.deepEqual(bag.pd, [])
})

test("fallback: a lead with no custom fields still shows its answers from our own store (Option B)", async () => {
    const { tower, store, bag } = await rig()
    const c = tower.pd!
    const p = (await c.call("POST", "/api/v2/persons", { body: { name: "Legacy Lee", emails: [{ value: "l@x.co", primary: true }] } })).data as any
    const lead = (await c.call("POST", "/api/v1/leads", { body: { title: "Invite request · Legacy Lee", person_id: p.id } })).data as any
    await store.put({ id: "x", key: "+13105550100", verified: true, createdAt: "", updatedAt: "", source: { questionSet: "qualifier" }, answers: { role: "exec" } as never, crm: { id: lead.id } })
    const row = (await tower.requests()).rows.find((r) => r.id === lead.id)!
    assert.equal(row.answerSource, "store"); assert.ok(row.answers.role, "answer text comes from the store")
    assert.deepEqual(bag.pd, [])
})

test("actions: assign, labels, note, archive, unarchive, convert and delete hit documented endpoints and change the lead", async () => {
    const { tower, bag } = await rig()
    const id = (await tower.requests()).rows[0]!.id
    const ok = async (key: any, arg: any = {}) => assert.ok((await tower.act(key, [id], arg))[0]!.ok, key)
    await ok("assign", { ownerId: 2 }); await ok("labels", { labelIds: [tower.s.mapping!.labelIds.invite] }); await ok("note", { text: "called them" })
    let row = (await tower.requests()).rows.find((r) => r.id === id)!
    assert.equal(row.ownerId, 2); assert.equal(row.ownerName, "Jae Park"); assert.deepEqual(row.labels, ["Budy · Invite"])
    await ok("archive", { reason: "dupe" })
    assert.equal((await tower.requests()).rows.find((r) => r.id === id), undefined)
    row = (await tower.requests(true)).rows.find((r) => r.id === id)!; assert.equal(row.archived, true)
    await ok("unarchive"); await ok("convert"); await ok("delete")
    assert.equal((await tower.requests(true)).rows.find((r) => r.id === id), undefined)
    assert.equal((await tower.act("assign", ["00000000-0000-4000-8000-000000000000"], { ownerId: 2 }))[0]!.ok, false)
    assert.equal((await tower.act("assign", [id], {}))[0]!.ok, false, "owner required")
    assert.deepEqual(bag.pd, [])
})

test("every action reports the documented token cost and scopes", async () => {
    const { tower } = await rig()
    const { actions } = await tower.requests()
    const by = Object.fromEntries(actions.map((a) => [a.key, a]))
    assert.equal(by.assign.tokens, 10); assert.equal(by.note.tokens, 10); assert.equal(by.delete.tokens, 6); assert.equal(by.convert.tokens, 40)
    assert.deepEqual(by.assign.scopes, ["leads:full"]); assert.ok(endpointInfo("POST", "/api/v1/notes"))
    assert.ok(tower.pd!.meter.tokens > 0 && tower.pd!.meter.dailyLeft! < 29_000)
})

test("a new submission is stored, forwarded to Pipedrive (labelled, owned, with custom fields) and posted to the leads channel by the default rule", async () => {
    const { tower, call, bag } = await rig()
    assert.equal(tower.slackActive(), false)
    const ch = (await tower.channels()).find((c) => c.name === "leads")!
    await tower.setDefaultChannel(ch.id)
    assert.equal(tower.slackActive(), true)
    const r = await call("/lead", { questionSet: "senior-living", answers: senior })
    assert.equal(r.status, 200)
    const posted = tower.slackDemo!.messages.find((m) => !m.dmUser)!   // the owner DM is the other message
    assert.ok(tower.slackDemo!.messages.some((m) => m.dmUser === "U_WILL"), "owner is DMed")
    assert.match(posted.text, /^<!here> <@U_WILL> /)
    assert.equal(posted.channelName, "leads"); assert.match(posted.text, /Sam Lee/)
    assert.ok(JSON.stringify(posted.blocks).includes("Acme Senior Living") && JSON.stringify(posted.blocks).includes("tower_claim"))
    const row = (await tower.requests()).rows.find((x) => x.person.email === "Sam@Acme.org" || x.person.email === "sam@acme.org")
    assert.ok(row, "lead is in Pipedrive"); assert.equal(row!.answers.organization, "Acme Senior Living")
    const cd = tower.s.deliveries.find((d) => d.purpose === "channel")!
    assert.equal(cd.status, "sent"); assert.ok(cd.permalink)
    assert.deepEqual(bag.pd, []); assert.deepEqual(bag.slack, [])
})

test("rules: track filter, verified-only, and the legacy notifier is used when no rule is active", async () => {
    const { tower, call } = await rig()
    const chans = await tower.channels(), leads = chans.find((c) => c.name === "leads")!, sales = chans.find((c) => c.name === "sales")!
    tower.setRules([
        { id: "a", name: "Senior only", enabled: true, events: ["new"], tracks: ["senior-living"], verifiedOnly: false, channel: leads.id, channelName: leads.name, templateId: "senior-default" },
        { id: "b", name: "Verified invites", enabled: true, events: ["new"], tracks: ["invite"], verifiedOnly: true, channel: sales.id, channelName: sales.name, templateId: "compact" },
        { id: "c", name: "Disabled", enabled: false, events: ["new"], tracks: [], verifiedOnly: false, channel: sales.id, channelName: sales.name, templateId: "compact" },
    ])
    await call("/lead", { questionSet: "senior-living", answers: senior })
    assert.deepEqual(tower.slackDemo!.messages.filter((m) => !m.dmUser).map((m) => m.channelName), ["leads"])
    tower.setRules([]); tower.s.deliveries = []
    await call("/lead", { questionSet: "senior-living", answers: { ...senior, email: "other@acme.org" } })
    assert.equal(tower.slackDemo!.messages.filter((m) => !m.dmUser).length, 1, "no active rule: tower does not post")
})

test("delivery recovery: joins a channel the bot isn't in, retries after a rate limit, logs failures and retries on demand", async () => {
    const { tower, call, bag } = await rig()
    const sen = (await tower.channels()).find((c) => c.name === "senior-living-leads")!
    assert.equal(sen.is_member, false)
    tower.setRules([{ id: "r", name: "r", enabled: true, events: ["new"], tracks: [], verifiedOnly: false, channel: sen.id, channelName: sen.name, templateId: "senior-default" }])
    tower.slackDemo!.throttleNext(1)
    await call("/lead", { questionSet: "senior-living", answers: senior })
    const chan = () => tower.s.deliveries.find((d) => d.purpose === "channel")!
    assert.equal(chan().status, "sent"); assert.equal(chan().attempts, 1)
    assert.equal(tower.slackDemo!.channels.find((c) => c.id === sen.id)!.is_member, true)
    // a missing channel: failure is recorded, the request is not lost, retry works once fixed
    tower.setRules([{ id: "bad", name: "bad", enabled: true, events: ["new"], tracks: [], verifiedOnly: false, channel: "CNOPE", channelName: "gone", templateId: "senior-default" }])
    const r = await call("/lead", { questionSet: "senior-living", answers: { ...senior, email: "two@acme.org" } })
    assert.equal(r.status, 200)
    const failed = chan()
    assert.equal(failed.status, "failed"); assert.equal(failed.error, "channel_not_found")
    failed.channel = tower.slackDemo!.channels[0]!.id
    const retried = await tower.retry(failed.id)
    assert.equal(retried.status, "sent"); assert.equal(retried.attempts, 2)
    assert.deepEqual(bag.slack, [])
})

test("Slack buttons: Claim sets the Pipedrive owner from the clicker's email; Archive archives; unknown users get an ephemeral reply", async () => {
    const { tower, call, bag } = await rig()
    tower.setRules([{ id: "r", name: "r", enabled: true, events: ["new"], tracks: [], verifiedOnly: false, channel: "C01LEADS", channelName: "leads", templateId: "senior-default" }])
    await call("/lead", { questionSet: "senior-living", answers: senior })
    const d = tower.s.deliveries[0]!, leadId = d.leadId!
    await tower.simulateClick(d.id, "tower_claim", "U_GUEST")
    assert.match(tower.slackDemo!.ephemerals[0]!.text, /No active Pipedrive user/)
    assert.equal((await tower.requests()).rows.find((r) => r.id === leadId)!.ownerId, 1)
    await tower.simulateClick(d.id, "tower_claim", "U_JAE")
    const row = (await tower.requests()).rows.find((r) => r.id === leadId)!
    assert.equal(row.ownerId, 2)
    const msg = tower.slackDemo!.messages.find((m) => m.ts === d.ts)!
    assert.ok(msg.updated && !JSON.stringify(msg.blocks).includes('"actions"') && JSON.stringify(msg.blocks).includes("Claimed by"))
    await tower.simulateClick(d.id, "tower_archive", "U_WILL")
    assert.equal((await tower.requests()).rows.find((r) => r.id === leadId), undefined)
    assert.deepEqual(tower.s.deliveries.filter((x) => x.kind === "action").map((x) => x.status).sort(), ["failed", "sent", "sent"])
    assert.deepEqual(bag.slack, [])
})

test("message templates respect Block Kit limits and escape user text", () => {
    const t = defaultTemplates()[0]!
    const data = { ...sampleData("invite"), leadId: "abc", person: { name: "Eve <script>&", email: "e@x.co", phone: "" }, answers: { role: "x".repeat(5000), goals: "a" } }
    const m = buildMessage({ ...t, header: "H".repeat(400) }, data) as { text: string; blocks: any[] }
    assert.equal(m.blocks[0].text.text.length, 150)
    assert.ok(JSON.stringify(m.blocks).includes("Eve &lt;script&gt;&amp;") && !m.text.includes("<"))
    for (const b of m.blocks) if (b.fields) { assert.ok(b.fields.length <= 10); for (const f of b.fields) assert.ok(f.text.length <= 2000) }
    const actions = m.blocks.find((b) => b.type === "actions")
    assert.ok(actions.elements.length <= 25 && actions.elements.every((e: any) => e.type === "button" && e.action_id))
    assert.ok(!buildMessage(t, sampleData("invite")).blocks.some((b: any) => JSON.stringify(b).includes("tower_claim")), "sample messages carry no live actions")
})

test("slack client: GET methods use the query string, errors map to SlackError with retry-after", async () => {
    const calls: string[] = []
    const f = (async (u: string, i: RequestInit) => { calls.push(`${i.method} ${u}`); return u.includes("postMessage") ? new Response("{}", { status: 429, headers: { "retry-after": "7" } }) : new Response(JSON.stringify({ ok: true, channels: [], response_metadata: {} })) }) as unknown as typeof fetch
    const c = new SlackClient("xoxb-t", f)
    await c.listChannels()
    assert.match(calls[0]!, /^GET https:\/\/slack\.com\/api\/conversations\.list\?types=public_channel%2Cprivate_channel/)
    await assert.rejects(c.post("C1", "hi"), (e: unknown) => e instanceof SlackError && e.code === "ratelimited" && e.retryAfter === 7)
})

test("Socket Mode: connects, acknowledges every envelope, hands interactive payloads over, and reconnects on disconnect", async () => {
    const sockets: any[] = []
    class FakeWS { onopen: any; onmessage: any; onclose: any; onerror: any; sent: string[] = []; closed = false
        constructor(public url: string) { sockets.push(this) }
        send(d: string) { this.sent.push(d) } close() { this.closed = true; this.onclose?.({}) } }
    const opens: string[] = []
    const f = (async (u: string, i: RequestInit) => { opens.push(`${u} ${(i.headers as any).Authorization}`); return new Response(JSON.stringify({ ok: true, url: "wss://x/link" })) }) as unknown as typeof fetch
    const got: any[] = []
    const r = new SocketRunner({ appToken: "xapp-1-a", fetchImpl: f, WebSocketImpl: FakeWS as any, onInteractive: (p) => { got.push(p) }, backoffMs: () => 0 })
    await r.start()
    sockets[0].onmessage({ data: JSON.stringify({ type: "hello" }) })
    assert.equal(r.status, "connected")
    sockets[0].onmessage({ data: JSON.stringify({ type: "interactive", envelope_id: "E1", payload: { type: "block_actions", n: 1 } }) })
    assert.deepEqual(JSON.parse(sockets[0].sent[0]), { envelope_id: "E1" })
    await new Promise((x) => setTimeout(x, 5)); assert.equal(got[0].n, 1)
    sockets[0].onmessage({ data: JSON.stringify({ type: "disconnect", reason: "refresh_requested" }) })
    await new Promise((x) => setTimeout(x, 20))
    assert.equal(sockets.length, 2, "reconnected"); assert.equal(opens.length, 2); assert.match(opens[0]!, /apps\.connections\.open Bearer xapp-1-a$/)
    r.stop(); assert.equal(r.status, "off")
})

test("control tower API is localhost-only and never returns credentials", async () => {
    const { app, tower } = await rig()
    const blocked = await app.request("/api/tower/state", { headers: { host: "evil.example.com" } })
    assert.equal(blocked.status, 403)
    const ok = await app.request("/api/tower/state", { headers: { host: "localhost:8873" } })
    assert.equal(ok.status, 200)
    const text = JSON.stringify(await ok.json())
    assert.ok(!text.includes("demo-token") && !text.includes("xoxb-") && !/apiToken|botToken/.test(text))
    assert.ok(tower.pdView().connected)
})

test("bad credentials are reported clearly and nothing is connected", async () => {
    const t = new Tower({ store: new MemoryStore(), fetchImpl: (async () => new Response(JSON.stringify({ success: false, error: "unauthorized access" }), { status: 401 })) as unknown as typeof fetch })
    await assert.rejects(t.connectPipedrive({ companyDomain: "acme", apiToken: "bad-token" }), /401/)
    assert.equal(t.pdView().connected, false)
    await assert.rejects(t.connectPipedrive({ companyDomain: "not a domain!", apiToken: "x" }), /domain/)
    await assert.rejects(t.connectSlack({ botToken: "nope" }), /xoxb-/)
})
