/* Offline checks for the Slack automation (stage 10): routing + DM, repeat threads, reminders/escalation, digest, and
   Pipedrive events via polling and webhook. Each runs the real Tower against the strict fakes with a manual clock, and
   fails if any call it made is flagged by the docs verdict. */
import { MemoryStore } from "../adapters/store.ts"
import type { InviteRequest } from "../types.ts"
import { Tower } from "../tower/service.ts"
import type { CheckDef } from "./suite.ts"

const MON_10_PT = Date.parse("2026-12-07T18:00:00Z")
const must = (c: unknown, m: string) => { if (!c) throw new Error(m) }

async function rig() {
    const tower = new Tower({ store: new MemoryStore() })
    await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true })
    const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    let clock = MON_10_PT; tower.now = () => clock
    const crm = tower.dynamicCrm(undefined as never)
    const req = async (name: string) => {
        const email = `${name.toLowerCase()}@vt.example.invalid`
        const r: InviteRequest = { id: crypto.randomUUID(), key: `email:${email}`, verified: true, createdAt: new Date(clock).toISOString(), updatedAt: new Date(clock).toISOString(), source: { questionSet: "senior-living" }, answers: { firstName: name, lastName: "Check", email, phone: "", organization: "Acme", metBefore: "no", orgType: ["operator"] } as never }
        return { r, crm: await crm.createLead(r) }
    }
    const verdicts = () => tower.recorder.records.filter((x) => x.docs.verdict === "mismatch").map((x) => `${x.integration} ${x.docs.operation ?? ""}: ${x.docs.reasons.join("; ")}`)
    return { tower, ch, req, advance: (min: number) => { clock += min * 60_000 }, verdicts, slack: tower.slackDemo!, pd: tower.pdDemo! }
}
const clean = (v: () => string[]) => { const m = v(); must(m.length === 0, `docs mismatches: ${m.join(" | ")}`); return "no docs mismatches" }

export const AUTOMATION_CHECKS: CheckDef[] = [
    { id: "auto.routing", stage: 10, integration: "slack", feature: "Routing", title: "@here + owner mention in the channel, and an owner DM", ref: "slack-api-core · chat.postMessage, users.lookupByEmail", only: "offline", run: async (_env, step) => {
        const k = await rig(); const { r, crm } = await k.req("Ann"); let out: Awaited<ReturnType<Tower["onRequest"]>> = []
        await step("post", "Channel post carries <!here> and <@owner>", async () => { out = await k.tower.onRequest(r, crm, "new"); const p = k.slack.messages.find((m) => !m.dmUser)!; must(/^<!here> <@U_WILL> /.test(p.text), `text was "${p.text}"`); return p.text.slice(0, 40) })
        await step("dm", "Owner receives a DM with a Claim button (channel = user id)", async () => { const d = k.slack.messages.find((m) => m.dmUser)!; must(d.dmUser === "U_WILL" && JSON.stringify(d.blocks).includes("tower_claim"), "no DM"); must(out.some((x) => x.purpose === "dm" && x.status === "sent"), "dm delivery not logged"); return "DM sent" })
        await step("docs", "Every call matches the docs index", async () => clean(k.verdicts))
    } },
    { id: "auto.repeat", stage: 10, integration: "slack", feature: "Duplicates", title: "Repeat submission replies in the original thread, once per day", ref: "slack-blocks-and-messages · thread_ts", only: "offline", run: async (_env, step) => {
        const k = await rig(); const { r, crm } = await k.req("Bo"); const first = await k.tower.onRequest(r, crm, "new")
        await step("thread", "Second submission becomes a thread reply", async () => { const a = await k.tower.onRequest(r, crm, "updated"); must(a.length === 1 && a[0]!.threadTs === first[0]!.ts, "not threaded"); return "threaded" })
        await step("throttle", "Third within 24h is suppressed; after 24h allowed", async () => { must((await k.tower.onRequest(r, crm, "updated")).length === 0, "not throttled"); k.advance(25 * 60); must((await k.tower.onRequest(r, crm, "updated")).length === 1, "not re-allowed") })
        await step("docs", "Every call matches the docs index", async () => clean(k.verdicts))
    } },
    { id: "auto.reminders", stage: 10, integration: "slack", feature: "Reminders", title: "Stale unclaimed lead: thread, DM, escalation; claim stops them", ref: "business-hours policy", only: "offline", run: async (_env, step) => {
        const k = await rig(); k.tower.automation.a.reminders.enabled = true; k.tower.automation.a.reminders.businessOnly = false
        const { r, crm } = await k.req("Cy"); await k.tower.onRequest(r, crm, "new")
        await step("quiet", "Nothing is sent before the first threshold", async () => must((await k.tower.automation.remindTick()).length === 0, "early reminder"))
        await step("ladder", "30 min thread → 120 min DM → 24 h escalation", async () => {
            k.advance(31); const a = await k.tower.automation.remindTick(); must(a.length === 1 && !!a[0]!.threadTs, "no thread reminder")
            k.advance(90); const b = await k.tower.automation.remindTick(); must(b[0]?.recipient === "U_WILL", "no DM")
            k.advance(1320); await k.tower.automation.remindTick(); must(/U_JEFE/.test(k.slack.messages[0]!.text), "escalation did not reach el-jefe")
        })
        await step("claim", "Claiming stops reminders", async () => {
            const b = await k.req("Di"); await k.tower.onRequest(b.r, b.crm, "new"); const p = k.tower.s.deliveries.find((d) => d.leadId === b.crm.id && d.purpose === "channel")!
            await k.tower.simulateClick(p.id, "tower_claim", "U_WILL"); k.advance(3000); must((await k.tower.automation.remindTick()).filter((d) => d.leadId === b.crm.id).length === 0, "reminded after claim")
        })
        await step("docs", "Every call matches the docs index", async () => clean(k.verdicts))
    } },
    { id: "auto.digest", stage: 10, integration: "slack", feature: "Digest", title: "Digest counts open and unclaimed leads, sent once per day", ref: "digest policy", only: "offline", run: async (_env, step) => {
        const k = await rig(); const { r, crm } = await k.req("Fo"); await k.tower.onRequest(r, crm, "new"); k.tower.automation.a.digest.enabled = true
        await step("send", "Digest posts once", async () => { const a = await k.tower.automation.digestRun(); must(a.delivery?.status === "sent", "not sent"); must((await k.tower.automation.digestRun()).skipped === "already sent today", "sent twice"); return a.text })
        await step("docs", "Every call matches the docs index", async () => clean(k.verdicts))
    } },
    { id: "auto.events", stage: 10, integration: "pipedrive", feature: "Pipedrive events", title: "Polling and webhook events reach Slack; echoes and retries are dropped", ref: "pipedrive-webhooks · v2 payload", only: "offline", run: async (_env, step) => {
        const k = await rig(); k.tower.now = () => Date.now(); const A = k.tower.automation
        A.a.events.rules = [{ id: "r", name: "events", enabled: true, kinds: ["lead.owner_changed", "lead.archived"], channel: k.ch.id, channelName: k.ch.name, mentionOwner: true, dmOwner: false, thread: false }]
        const { r, crm } = await k.req("Gi"); await k.tower.onRequest(r, crm, "new")
        await step("poll", "Baseline, then an external owner change is announced", async () => {
            must((await A.poll()).baseline, "no baseline")
            await k.pd.fetch(`https://demo.pipedrive.com/api/v1/leads/${crm.id}`, { method: "PATCH", headers: { "x-api-token": "demo-token", "content-type": "application/json" }, body: JSON.stringify({ owner_id: 3 }) })
            await A.poll(); must(k.tower.s.deliveries.some((d) => d.purpose === "pipedrive" && d.status === "sent"), "owner change not announced")
        })
        await step("echo", "The tower's own writes are not announced back", async () => { const n = k.tower.s.deliveries.length; await k.tower.act("assign", [crm.id], { ownerId: 2 }); await A.poll(); must(k.tower.s.deliveries.length === n, "own write echoed") })
        await step("webhook", "Webhook: auth, parse, dispatch, retry dedupe", async () => {
            const w = A.a.events.webhook; w.enabled = true; w.user = "tower"; w.password = "pw"; const basic = "Basic " + Buffer.from("tower:pw").toString("base64")
            const body = { meta: { action: "change", entity: "lead", id: "evt-1", timestamp: "2026-12-07T10:00:00Z", version: "2.0", webhook_id: 1, company_id: 1, user_id: 1, attempt: 1 }, data: { id: crm.id, title: "Senior Living inquiry · Gi Check", owner_id: 1, is_archived: true }, previous: { is_archived: false } }
            must((await A.receiveWebhook(undefined, body)).status === 401, "unauthenticated accepted")
            must((await A.receiveWebhook(basic, body)).body.delivered === 1, "not delivered"); must((await A.receiveWebhook(basic, body)).body.delivered === 0, "retry not deduped")
        })
        await step("docs", "Every call matches the docs index", async () => clean(k.verdicts))
    } },
]
