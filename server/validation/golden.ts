/* Golden-example checks: the JSON examples printed in the crawled Pipedrive and Slack docs, replayed against our code.
   Examples are read straight from docs/(pipedrive|slack)/_sources at run time, so a docs refresh changes the expectations. They prove
   structure (keys, types, envelope shapes), not live behavior. Used by test/golden.test.ts and by suite stage 9. */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { MemoryStore } from "../adapters/store.ts"
import { fakePipedrive } from "../tower/fake-pipedrive.ts"
import { fakeSlack } from "../tower/fake-slack.ts"
import { PipedriveClient, fieldSpecs } from "../tower/pipedrive.ts"
import { Tower } from "../tower/service.ts"
import { SlackClient, SlackError } from "../tower/slack.ts"
import { SocketRunner } from "../tower/socket.ts"
import { buildMessage, defaultTemplates, sampleData, withOutcome } from "../tower/messages.ts"
import { META_REQUIRED, WebhookError, parseWebhookEvent } from "../tower/webhook.ts"
import { classify, type CallRecord } from "./recorder.ts"
import { PD, pdEndpoint } from "./docs.ts"

const SLACK_DIR = new URL("../../docs/slack/_sources/pages/", import.meta.url), PD_GUIDES = new URL("../../docs/pipedrive/_sources/guides/", import.meta.url)

/** Parse an example from the docs: placeholders (<x>, ( the object … )), elisions (…), // comments and trailing commas are tolerated. */
export function lenientJson(raw: string): unknown | undefined {
    const s = raw.split("\n").filter((l) => !/^\s*(\.\.\.|…)\s*$/.test(l)).map((l) => l.replace(/(^|[\s,{[])\/\/[^"\n]*$/, "$1")).join("\n")
        .replace(/\{\s*(\.\.\.|…)\s*\}/g, "{}").replace(/\[\s*(\.\.\.|…)\s*\]/g, "[]")
        .replace(/\(\s*the [^)]*\)/g, "{}").replace(/(?<=[:[,]\s*)<\$?[^>\n"]+>/g, '"x"').replace(/^(\s*"[^"\n]+")[ \t]+(?=["\d{[tfn-])/gm, "$1: ").replace(/,(\s*[}\]])/g, "$1") // docs typo: "started" "2020-…" (missing colon)
    try { return JSON.parse(s) } catch { return undefined }
}
export function fences(url: URL): unknown[] {
    if (!existsSync(url)) return []
    const out: unknown[] = []
    for (const m of readFileSync(url, "utf8").matchAll(/```[a-z]*\n([\s\S]*?)```/g)) { const j = lenientJson(m[1]!); if (j !== undefined && j !== null && typeof j === "object") out.push(j) }
    return out
}
const slackPage = (name: string) => new URL(name + ".md", SLACK_DIR)
const keys = (o: unknown) => (o && typeof o === "object" ? Object.keys(o as object) : [])
const eq = (c: unknown, m: string) => { if (!c) throw new Error(m) }

export type GoldenCtx = { records?: CallRecord[] }
export type Golden = { id: string; title: string; source: string; run: (ctx: GoldenCtx) => Promise<string> }
const IGNORE = new Set(["warning", "response_metadata", "needed", "provided", "deprecated_argument"])

export const GOLDEN: Golden[] = [
    { id: "slack.responses", title: "Fake Slack success responses carry every top-level key in the doc example", source: "docs/slack reference/methods/*", run: async () => {
        const f = fakeSlack(), c = new SlackClient("xoxb-t", f.fetch), app = new SlackClient("xapp-t", f.fetch)
        const posted = await c.post("C01LEADS", "x")
        const calls: [string, () => Promise<any>][] = [
            ["auth.test", () => c.authTest()], ["conversations.list", () => c.api("conversations.list", {})], ["conversations.join", () => c.api("conversations.join", { channel: "C02SENIOR" })],
            ["chat.postMessage", () => c.post("C01LEADS", "x")], ["chat.update", () => c.update(posted.channel, posted.ts, "y")], ["chat.postEphemeral", () => c.ephemeral("C01LEADS", "U_WILL", "z")],
            ["chat.getPermalink", () => c.permalink(posted.channel, posted.ts)], ["users.info", () => c.userInfo("U_WILL")], ["users.lookupByEmail", () => c.api("users.lookupByEmail", { email: "will@budy.bot" })],
            ["apps.connections.open", () => app.api("apps.connections.open")], ["chat.delete", () => c.delete(posted.channel, posted.ts)],
        ]
        const gaps: string[] = []; let n = 0
        for (const [m, call] of calls) {
            const ex = fences(slackPage(`reference__methods__${m}`)).find((j: any) => j.ok === true) as Record<string, unknown> | undefined
            if (!ex) { gaps.push(`${m}: no success example in the docs`); continue }
            const got = await call(); n++
            const missing = keys(ex).filter((k) => !IGNORE.has(k) && !(k in got)); if (missing.length) gaps.push(`${m}: fake lacks ${missing.join(", ")}`)
        }
        eq(!gaps.length, gaps.join("; ")); return `${n} methods match their doc examples`
    } },
    { id: "slack.errors", title: "Every documented error example surfaces as SlackError and is classified", source: "docs/slack reference/methods/*", run: async () => {
        const names = new Set<string>()
        for (const f of readdirSync(SLACK_DIR)) if (f.startsWith("reference__methods__")) for (const j of fences(new URL(f, SLACK_DIR)) as any[]) if (j.ok === false && typeof j.error === "string") names.add(j.error)
        const bad: string[] = [], unclassified: string[] = []
        for (const e of names) {
            const c = new SlackClient("xoxb-t", (async () => new Response(JSON.stringify({ ok: false, error: e }), { status: 200 })) as unknown as typeof fetch)
            try { await c.authTest(); bad.push(`${e}: no error thrown`) } catch (x) { if (!(x instanceof SlackError) || x.code !== e) bad.push(`${e}: got ${x}`) }
            if (classify("slack", 200, e) === "unknown") unclassified.push(e)
        }
        eq(names.size > 10, `only found ${names.size} documented error examples`); eq(!bad.length, bad.join("; "))
        eq(!unclassified.length, `unclassified documented errors (add to classify): ${unclassified.join(", ")}`); return `${names.size} documented errors thrown as SlackError and classified`
    } },
    { id: "slack.block-actions", title: "Our button handler reads the doc's block_actions payload shape", source: "docs/slack reference/interaction-payloads/block_actions-payload", run: async () => {
        const doc = (fences(slackPage("reference__interaction-payloads__block_actions-payload")) as any[]).find((j) => j.type === "block_actions" && j.container?.type === "message_attachment") ?? (fences(slackPage("reference__interaction-payloads__block_actions-payload")) as any[]).find((j) => j.type === "block_actions" && j.message)
        eq(doc, "no message block_actions example in the docs")
        const need = ["type", "user.id", "channel.id", "message.ts", "actions.0.action_id", "actions.0.value"]
        const at = (o: any, p: string) => p.split(".").reduce((a, k) => a?.[k], o)
        const missing = need.filter((p) => at(doc, p) === undefined && !/value$/.test(p)); eq(!missing.length, `doc payload lacks paths our handler reads: ${missing.join(", ")}`)
        // run the real handler with the doc payload (only our ids substituted)
        const t = new Tower({ store: new MemoryStore() }); await t.connectPipedrive({ demo: true }); await t.connectSlack({ demo: true })
        const lead = (await t.requests()).rows[0]!; const d = await t.sendTest("C01LEADS", "invite", lead.id)
        const payload = JSON.parse(JSON.stringify(doc)); payload.user = { ...payload.user, id: "U_WILL" }; payload.channel = { ...payload.channel, id: "C01LEADS" }; payload.message = { ...payload.message, ts: d.ts }
        payload.actions = [{ ...payload.actions[0], action_id: "tower_claim", value: JSON.stringify({ lead: lead.id }) }]
        await t.interactive(payload)
        const log = t.s.deliveries.find((x) => x.kind === "action"); eq(log?.status === "sent", `handler did not complete: ${log?.error ?? "no action logged"}`); return "doc payload drove a real Claim"
    } },
    { id: "slack.socket-envelopes", title: "Socket Mode: doc hello/disconnect/interactive envelopes are handled and acked as documented", source: "docs/slack apis/events-api/using-socket-mode", run: async () => {
        const all = fences(slackPage("apis__events-api__using-socket-mode")) as any[]
        const hello = all.find((j) => j.type === "hello"), discs = all.filter((j) => j.type === "disconnect"), ackDoc = all.find((j) => j.envelope_id && !j.type), env = all.find((j) => j.envelope_id && j.type)
        eq(hello && discs.length >= 1 && (ackDoc || env), "docs lack hello/disconnect/envelope examples")
        const sockets: any[] = []; class WS { sent: string[] = []; onopen: any; onmessage: any; onclose: any; onerror: any; constructor(public url: string) { sockets.push(this) } send(s: string) { this.sent.push(s) } close() { this.onclose?.({}) } }
        const got: any[] = []; const r = new SocketRunner({ appToken: "xapp-1-a", fetchImpl: fakeSlack().fetch, WebSocketImpl: WS as any, onInteractive: (p) => { got.push(p) }, backoffMs: () => 0 })
        await r.start(); sockets[0].onmessage({ data: JSON.stringify(hello) }); eq(r.status === "connected", "doc hello did not connect")
        const e = { ...(env ?? ackDoc), type: "interactive", envelope_id: String((env ?? ackDoc).envelope_id), payload: (env ?? ackDoc).payload ?? { type: "block_actions" } }
        sockets[0].onmessage({ data: JSON.stringify(e) }); const ack = JSON.parse(sockets[0].sent[0]); eq(ack.envelope_id === e.envelope_id, "ack lacks envelope_id")
        const docAckKeys = ackDoc ? keys(ackDoc) : ["envelope_id", "payload"]; eq(keys(ack).every((k) => docAckKeys.includes(k)), `ack has keys the docs do not show: ${keys(ack)}`)
        let reconnects = 0; for (const d of discs) { const before = sockets.length; sockets.at(-1).onmessage({ data: JSON.stringify(d) }); await new Promise((x) => setTimeout(x, 25)); if (sockets.length > before) reconnects++ }
        r.stop(); eq(reconnects === discs.length, `reconnected on ${reconnects}/${discs.length} documented disconnects`); return `hello, ack and ${discs.length} disconnect variant(s) handled`
    } },
    { id: "slack.blocks-structure", title: "Every block and element we send uses only keys the Block Kit docs show", source: "docs/slack reference/block-kit/*", run: async () => {
        const seen = new Map<string, Set<string>>(); const walk = (n: any) => { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== "object") return; if (typeof n.type === "string") { const s = seen.get(n.type) ?? new Set(); keys(n).forEach((k) => s.add(k)); seen.set(n.type, s) } Object.values(n).forEach(walk) }
        for (const f of readdirSync(SLACK_DIR)) if (/^(reference__block-kit|block-kit|messaging__formatting)/.test(f)) fences(new URL(f, SLACK_DIR)).forEach(walk)
        eq(["header", "section", "actions", "button", "context", "divider", "mrkdwn", "plain_text"].every((t) => seen.has(t)), `docs examples missing types: ${["header", "section", "actions", "button", "context", "divider"].filter((t) => !seen.has(t))}`)
        const bad: string[] = []; let nodes = 0
        const check = (n: any, where: string) => { if (Array.isArray(n)) return n.forEach((x) => check(x, where)); if (!n || typeof n !== "object") return; if (typeof n.type === "string") { nodes++; const allowed = seen.get(n.type); if (!allowed) bad.push(`${where}: type "${n.type}" never appears in the docs`); else for (const k of keys(n)) if (!allowed.has(k)) bad.push(`${where}: ${n.type}.${k} not shown in the docs`) } Object.values(n).forEach((x) => check(x, where)) }
        for (const t of defaultTemplates()) for (const tr of ["invite", "senior-living"] as const) { const m = buildMessage(t, sampleData(tr)); check(m.blocks, `${t.id}/${tr}`); check(withOutcome(m.blocks as any[], "done"), `${t.id}/${tr}/outcome`) }
        eq(!bad.length, [...new Set(bad)].slice(0, 5).join("; ")); return `${nodes} nodes checked against ${seen.size} documented types`
    } },
    { id: "pipedrive.webhook-payload", title: "The doc's webhook v2 example parses; our required meta keys are all documented", source: "docs/pipedrive guides/guide-for-webhooks-v2", run: async () => {
        const doc = fences(new URL("guide-for-webhooks-v2.md", PD_GUIDES)).find((j: any) => j.meta && "data" in j && "previous" in j) as any
        eq(doc, "webhook example not found in the guide")
        const undocumented = META_REQUIRED.filter((k) => !(k in doc.meta)); eq(!undocumented.length, `parser requires meta keys the docs do not show: ${undocumented}`)
        const ev = parseWebhookEvent({ ...doc, meta: { ...doc.meta, action: "change", id: "11111111-1111-1111-1111-111111111111" } })
        eq(ev.dedupeKey && ev.entity === doc.meta.entity && ev.attempt === 1, "parsed event wrong")
        for (const k of ["id", "attempt", "action"]) { const m = { ...doc.meta, action: "create" }; delete (m as any)[k]; try { parseWebhookEvent({ ...doc, meta: m }); throw new Error(`accepted payload without meta.${k}`) } catch (e) { eq(e instanceof WebhookError, String((e as Error).message)) } }
        try { parseWebhookEvent({ ...doc, meta: { ...doc.meta, version: "1.0", action: "create" } }); throw new Error("accepted v1 payload") } catch (e) { eq(e instanceof WebhookError, String((e as Error).message)) }
        return `meta keys: ${keys(doc.meta).length} documented, ${META_REQUIRED.length} required`
    } },
    { id: "pipedrive.fake-complete", title: "Fake Pipedrive responses have every documented property and nothing undocumented", source: "docs/pipedrive/index responseData", run: async () => {
        const f = fakePipedrive(), c = new PipedriveClient({ companyDomain: "d", apiToken: "t" }, f.fetch)
        const person = (await c.call<any>("POST", "/api/v2/persons", { body: { name: "g", emails: [{ value: "g@example.invalid", primary: true }] } })).data
        const lead = (await c.call<any>("POST", "/api/v1/leads", { body: { title: "g", person_id: person.id } })).data
        const conv = (await c.call<any>("POST", `/api/v2/leads/${lead.id}/convert/deal`, { body: {} })).data
        const cases: [string, string, any][] = [
            ["POST", "/api/v2/persons", person], ["POST", "/api/v1/leads", lead], ["GET", "/api/v1/leads", (await c.call<any>("GET", "/api/v1/leads")).data], ["GET", "/api/v1/users/me", (await c.call<any>("GET", "/api/v1/users/me")).data],
            ["GET", "/api/v1/users", (await c.call<any>("GET", "/api/v1/users")).data], ["POST", "/api/v1/leadLabels", (await c.call<any>("POST", "/api/v1/leadLabels", { body: { name: "g", color: "blue" } })).data],
            ["POST", "/api/v2/dealFields", (await c.call<any>("POST", "/api/v2/dealFields", { body: { field_name: "g", field_type: "varchar" } })).data], ["GET", "/api/v2/dealFields", (await c.call<any>("GET", "/api/v2/dealFields")).data],
            ["POST", "/api/v1/notes", (await c.call<any>("POST", "/api/v1/notes", { body: { content: "g", lead_id: lead.id } })).data], ["POST", "/api/v2/leads/{id}/convert/deal", conv],
            ["GET", "/api/v2/leads/{id}/convert/status/{conversion_id}", (await c.call<any>("GET", `/api/v2/leads/${lead.id}/convert/status/${conv.conversion_id}`)).data],
            ["POST", "/api/v1/webhooks", (await c.call<any>("POST", "/api/v1/webhooks", { body: { subscription_url: "https://x.invalid", event_action: "create", event_object: "lead", name: "g" } })).data],
        ]
        const bad: string[] = []
        for (const [m, p, d] of cases) {
            const ep = PD.find((e) => e.method === m && e.path === p), props: string[] = (ep as any)?.responseData?.properties ?? []
            if (!props.length) { bad.push(`${m} ${p}: no documented schema to compare`); continue }
            for (const item of Array.isArray(d) ? d.slice(0, 3) : [d]) {
                const missing = props.filter((k) => !(k in item)), extra = keys(item).filter((k) => !props.includes(k) && !/^[0-9a-f]{40}$/.test(k))
                if (missing.length || extra.length) bad.push(`${m} ${p}: missing [${missing.slice(0, 4)}] undocumented [${extra.slice(0, 4)}]`)
            }
        }
        eq(!bad.length, bad.join("; ")); return `${cases.length} endpoints schema-complete`
    } },
    { id: "pipedrive.request-enums", title: "Request values we send respect the documented enums and required fields", source: "docs/pipedrive/index body schemas", run: async (ctx) => {
        const bad: string[] = []; let n = 0
        for (const r of ctx.records ?? []) {
            if (r.integration !== "pipedrive" || !r.reqBody || typeof r.reqBody !== "object" || !r.operation) continue
            const ep = pdEndpoint(r.method, r.path); const props = ep?.body?.properties as Record<string, { enum?: unknown[] | null; type?: string }> | undefined; if (!props) continue
            for (const [k, v] of Object.entries(r.reqBody as Record<string, unknown>)) { const en = props[k]?.enum; if (en && !en.includes(v as never)) bad.push(`${r.method} ${r.path}: ${k}="${String(v)}" not in [${en.slice(0, 6)}]`); n++ }
            for (const k of ep?.body?.required ?? []) if (!(k in (r.reqBody as object))) bad.push(`${r.method} ${r.path}: missing required ${k}`)
        }
        const ft = (PD.find((e) => e.method === "POST" && e.path === "/api/v2/dealFields")?.body?.properties as any)?.field_type?.enum as string[] | undefined
        for (const s of fieldSpecs()) if (ft && !ft.includes(s.type)) bad.push(`custom field type "${s.type}" not in dealFields enum`)
        eq(!bad.length, [...new Set(bad)].slice(0, 5).join("; ")); return `${n} sent values checked${ctx.records?.length ? "" : " (no recorded run supplied; static checks only)"}`
    } },
]
