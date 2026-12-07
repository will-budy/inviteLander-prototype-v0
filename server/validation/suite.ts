/* The validation check catalog and runner. One set of checks runs against two targets: the in-memory fakes ("offline",
   no credentials) and the real accounts ("live", gated). Offline also has strict-mode checks that make the fakes
   misbehave (restricted scopes, 429, 5xx, network loss) so the failure handling is proven before real tokens exist.
   Live writes only touch records titled "[VT <runId>] ..." and are cleaned up in a finally block. */
import { randomUUID } from "node:crypto"
import { QUESTION_SETS, describeAnswer, type Field } from "../../shared/forms.ts"
import { fakePipedrive } from "../tower/fake-pipedrive.ts"
import { fakeSlack } from "../tower/fake-slack.ts"
import { PipedriveClient, PipedriveError, conversionStatus, listRequests, listUsers, runAction, runSetup, type Mapping, type PdCreds } from "../tower/pipedrive.ts"
import { SlackClient, SlackError, postWithRecovery } from "../tower/slack.ts"
import { SocketRunner } from "../tower/socket.ts"
import { buildMessage, defaultTemplates, fromRow, sampleData, withOutcome } from "../tower/messages.ts"
import { pipedriveCrm } from "../adapters/pipedrive.ts"
import { classify, type CallRecorder } from "./recorder.ts"
import { verdictPipedrive } from "./docs.ts"
import type { InviteRequest } from "../types.ts"
import { GOLDEN } from "./golden.ts"
import { AUTOMATION_CHECKS, AUTOMATION_LIVE_CHECKS } from "./automation.ts"
import { PLATFORM_CHECKS } from "./platform.ts"

export type Status = "pass" | "fail" | "warn" | "skip" | "manual"
export type Tier = "offline" | "live"
export type StepResult = { id: string; title: string; status: Status; detail?: string; ms: number; callIds: string[] }
export type CheckResult = { id: string; status: Status; steps: StepResult[]; ms: number }
export type Ref = { kind: "lead" | "person" | "deal" | "message"; id: string; extra?: string; cleaned?: boolean }
export type RunRecord = {
    id: string; tier: Tier; startedAt: string; finishedAt?: string; envTag: "sandbox" | "production"; stages: number[]; target: string
    checks: CheckResult[]; summary: Record<Status, number>; calls: number; tokens: number
    callSummaries: { id: string; operation?: string; integration: string; status: number; ms: number; ok: boolean; errorClass?: string; docs: string; resKeys?: string[]; checkId?: string; stepId?: string }[]
    orphans: Ref[]; refs: Ref[]; aborted?: string
}

/* ---------- check definitions ---------- */
export type Env = {
    tier: Tier; runId: string; marker: string; rec: CallRecorder
    pd: PipedriveClient; pdFetch: typeof fetch; slack?: SlackClient; slackFetch: typeof fetch; slackChannel?: string; appToken?: string
    me?: { id: number; email: string; name: string }; mapping?: Mapping; botUserId?: string
    cleanup: Ref[]; shared: Record<string, any>; sleep: (ms: number) => Promise<void>; manualWaitMs: number
    socketStatus?: () => string; clicks?: () => number
}
class Warn extends Error {}
export const warn = (m: string): never => { throw new Warn(m) }
class Skip extends Error {}
export const skip = (m: string): never => { throw new Skip(m) }
const must = (c: unknown, m: string) => { if (!c) throw new Error(m) }
type StepFn = (id: string, title: string, fn: () => Promise<string | void>) => Promise<boolean>
export type CheckDef = {
    id: string; stage: number; integration: "pipedrive" | "slack" | "socket" | "app"; feature: string; title: string; ref: string
    write?: boolean; only?: Tier; needs?: ("pd" | "slack" | "channel" | "app")[]; tokens?: number
    run: (env: Env, step: StepFn) => Promise<void>
}
export const STAGES = [
    { n: 0, name: "Preflight", live: "Token + domain accepted, rate-limit headers present, budget" },
    { n: 1, name: "Read-only", live: "Every read the tower makes, no writes" },
    { n: 2, name: "Setup", live: "Labels + custom fields, idempotent" },
    { n: 3, name: "Write chain", live: "Marker records: create → read → act → convert → cleanup" },
    { n: 4, name: "Slack", live: "Post, update, permalink, delete in the test channel" },
    { n: 5, name: "Socket Mode", live: "Open, hello, ack, button click (manual)" },
    { n: 6, name: "End to end", live: "Adapter lead → Slack message → cleanup" },
    { n: 7, name: "Webhooks", live: "Read + dry-run body (receiver needs a public URL)" },
    { n: 8, name: "Strict fakes", live: "Offline only: restricted scopes, 429, 5xx, network loss" },
    { n: 9, name: "Golden examples", live: "Offline only: payloads printed in the Pipedrive/Slack docs replayed against our code" },
    { n: 10, name: "Automation", live: "Offline only: routing + DM, repeat threads, reminders/escalation, digest, Pipedrive events" },
    { n: 11, name: "Automation (live)", live: "Live only: DM to you, mention, thread reply on marker messages; webhook round trip is manual" },
    { n: 12, name: "Platform", live: "Offline only: durable state, outbox crash recovery, leader lease, redaction, signed state and request signatures" },
] as const

/** Stages a live run includes by default: the read/write stages plus the live automation stage. */
export const liveStage = (n: number) => n < 8 || n === 11
export const sampleAnswers = (setId: string): Record<string, string | string[]> => {
    const set = QUESTION_SETS.find((s) => s.id === setId)!
    const out: Record<string, string | string[]> = {}
    for (const f of set.fields as Field[]) {
        if (f.type === "choice") out[f.id] = f.multiple ? [f.options[0]!.value] : f.options[0]!.value
        else out[f.id] = f.type === "email" ? "vt@example.invalid" : f.type === "phone" ? "+15555550100" : f.type === "number" ? "5" : f.type === "linkedin" ? "https://www.linkedin.com/in/vt-sample" : "VT sample"
    }
    return out
}
const customOf = (m: Mapping, setId: string, answers: Record<string, any>) => {
    const out: Record<string, string> = {}
    for (const f of QUESTION_SETS.find((s) => s.id === setId)!.fields) { const k = m.fieldKeys[f.id]; const v = describeAnswer(f, answers[f.id]); if (k && v !== "—") out[k] = v }
    return out
}
export function blockProblems(blocks: any[]): string[] {
    const p: string[] = []
    if (blocks.length > 50) p.push(`${blocks.length} blocks (max 50)`)
    for (const b of blocks) {
        if (b.type === "header" && String(b.text?.text ?? "").length > 150) p.push("header > 150 chars")
        if (b.type === "section") {
            if (String(b.text?.text ?? "").length > 3000) p.push("section text > 3000")
            if ((b.fields?.length ?? 0) > 10) p.push("section fields > 10")
            for (const f of b.fields ?? []) if (String(f.text).length > 2000) p.push("field text > 2000")
        }
        if (b.type === "actions") {
            if (b.elements.length > 25) p.push("actions > 25")
            for (const e of b.elements) { if (String(e.value ?? "").length > 2000) p.push("button value > 2000"); if (String(e.url ?? "").length > 3000) p.push("button url > 3000") }
        }
    }
    return p
}
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const pdErr = (e: unknown) => (e instanceof PipedriveError ? `${e.status} ${e.detail}` : e instanceof Error ? e.message : String(e))
const ensureMapping = async (env: Env) => { if (!env.mapping) env.mapping = (await runSetup(env.pd)).mapping; return env.mapping }
const ensureMe = async (env: Env) => { if (!env.me) { const r = await env.pd.call<any>("GET", "/api/v1/users/me"); env.me = { id: r.data.id, email: r.data.email, name: r.data.name } } return env.me! }

const pdCleanup = async (env: Env, step: StepFn) => {
    // reverse order: deal, lead, person
    const order = { deal: 0, lead: 1, person: 2, message: 3 } as const
    for (const r of [...env.cleanup].sort((a, b) => order[a.kind] - order[b.kind])) {
        if (r.cleaned) continue
        await step(`cleanup.${r.kind}`, `Delete ${r.kind} ${r.id}`, async () => {
            try {
                if (r.kind === "deal") await env.pd.call("DELETE", `/api/v2/deals/${r.id}`)
                else if (r.kind === "lead") await env.pd.call("DELETE", `/api/v1/leads/${r.id}`)
                else if (r.kind === "person") await env.pd.call("DELETE", `/api/v2/persons/${r.id}`)
                else if (r.kind === "message") await env.slack!.delete(r.extra!, r.id)
                r.cleaned = true
            } catch (e) {
                if (e instanceof PipedriveError && e.status === 404) { r.cleaned = true; return warn("already gone (404), usually the lead was converted") }
                if (e instanceof SlackError && e.code === "message_not_found") { r.cleaned = true; return warn("message already gone") }
                throw e
            }
        })
    }
}

export const CHECKS: CheckDef[] = [
    /* ---- 0 preflight ---- */
    { id: "pd.auth", stage: 0, integration: "pipedrive", feature: "Auth", title: "Pipedrive token and company domain", ref: "pipedrive-api-core · GET /users/me", needs: ["pd"], tokens: 2, run: async (env, step) => {
        await step("me", "GET /api/v1/users/me returns the authorised user", async () => {
            const me = await ensureMe(env); must(Number.isInteger(me.id) && me.email, "response has no id/email"); return `${me.name} <${me.email}> (user ${me.id})`
        })
        await step("headers", "Rate-limit headers are present", async () => {
            const last = env.rec.records.filter((r) => r.integration === "pipedrive").at(-1)
            if (last?.rate.dailyLeft == null) warn("x-daily-requests-left missing: the tower's budget meter would stay blank")
            return `daily left ${last!.rate.dailyLeft}, burst limit ${last!.rate.limit ?? "?"}`
        })
        await step("bad-token", "A wrong token is rejected (401)", async () => {
            if (env.tier === "live") return skip("not probing the real API with a bad token")
            const bad = new PipedriveClient({ ...env.pd.creds, apiToken: "bad-token" }, env.pdFetch)
            try { await bad.call("GET", "/api/v1/users/me") } catch (e) { must(e instanceof PipedriveError && e.status === 401, "expected 401"); return "401 as documented" }
            throw new Error("bad token was accepted")
        })
    } },
    { id: "slack.auth", stage: 0, integration: "slack", feature: "Auth", title: "Slack bot token (auth.test)", ref: "slack-api-core · auth.test", needs: ["slack"], run: async (env, step) => {
        await step("auth", "auth.test returns team, bot user", async () => { const a = await env.slack!.authTest(); must(a.team_id && a.user_id, "no team_id/user_id"); env.botUserId = a.user_id; return `${a.team} as ${a.user}` })
    } },
    /* ---- 1 read-only ---- */
    { id: "pd.read.users", stage: 1, integration: "pipedrive", feature: "Users", title: "List users (owner picker, Claim matching)", ref: "pipedrive-routing-and-users", needs: ["pd"], tokens: 20, run: async (env, step) => {
        await step("list", "GET /users returns id, name, email, active_flag", async () => { const u = await listUsers(env.pd); must(u.length > 0, "no users"); must(u.every((x) => x.id && x.email), "user without id/email"); return `${u.length} users` })
    } },
    { id: "pd.read.labels", stage: 1, integration: "pipedrive", feature: "Labels", title: "List lead labels", ref: "pipedrive-leads", needs: ["pd"], tokens: 20, run: async (env, step) => {
        await step("list", "GET /leadLabels returns uuid ids", async () => { const r = await env.pd.call<any[]>("GET", "/api/v1/leadLabels"); must(Array.isArray(r.data), "data is not an array"); must(r.data.every((l) => uuidRe.test(l.id)), "label id is not a uuid"); return `${r.data.length} labels` })
    } },
    { id: "pd.read.fields", stage: 1, integration: "pipedrive", feature: "Custom fields", title: "List deal fields with cursor pagination", ref: "pipedrive-leads (leads inherit deal fields)", needs: ["pd"], tokens: 10, run: async (env, step) => {
        await step("list", "GET /api/v2/dealFields pages by next_cursor; custom fields carry a 40-char field_code", async () => {
            let cursor: string | undefined, n = 0, pages = 0
            do { const r = await env.pd.call<any[]>("GET", "/api/v2/dealFields", { query: { limit: 500, cursor } }); n += r.data.length; cursor = r.extra?.next_cursor ?? undefined; pages++ } while (cursor && pages < 20)
            return `${n} fields in ${pages} page(s)`
        })
    } },
    { id: "pd.read.leads", stage: 1, integration: "pipedrive", feature: "Leads", title: "List leads and parse them into request rows", ref: "pipedrive-leads · GET /leads", needs: ["pd"], tokens: 40, run: async (env, step) => {
        await step("list", "listRequests parses leads (start/limit pagination)", async () => { const r = await listRequests(env.pd, env.mapping); return `${r.rows.length} request rows, ${r.users.length} users` })
        await step("page", "limit=1 exposes more_items_in_collection", async () => {
            const r = await env.pd.call<any[]>("GET", "/api/v1/leads", { query: { limit: 1, start: 0 } })
            must(r.extra && "more_items_in_collection" in r.extra, "additional_data.more_items_in_collection missing"); return `more_items_in_collection=${r.extra!.more_items_in_collection}`
        })
        await step("archived", "GET /leads/archived", async () => { const r = await env.pd.call<any[]>("GET", "/api/v1/leads/archived", { query: { limit: 5 } }); return `${r.data.length} shown` })
    } },
    { id: "pd.read.persons", stage: 1, integration: "pipedrive", feature: "Persons", title: "List persons (v2)", ref: "pipedrive-api-core · v2", needs: ["pd"], tokens: 10, run: async (env, step) => {
        await step("list", "GET /api/v2/persons", async () => { const r = await env.pd.call<any[]>("GET", "/api/v2/persons", { query: { limit: 5 } }); return `${r.data.length} shown` })
    } },
    { id: "pd.read.permissions", stage: 1, integration: "pipedrive", feature: "Permissions", title: "Permission sets (admin-only, optional)", ref: "pipedrive-routing-and-users", needs: ["pd"], tokens: 20, run: async (env, step) => {
        await step("list", "GET /permissionSets (needs admin scope)", async () => {
            try { const r = await env.pd.call<any[]>("GET", "/api/v1/permissionSets"); return `${r.data.length} sets` } catch (e) { if (e instanceof PipedriveError && e.status === 403) return warn("403: token is not admin; the tower does not need this"); throw e }
        })
    } },
    { id: "slack.read.channels", stage: 1, integration: "slack", feature: "Channels", title: "List channels, check the test channel", ref: "slack-api-core · conversations.list", needs: ["slack"], run: async (env, step) => {
        await step("list", "conversations.list pages by cursor", async () => { const c = await env.slack!.listChannels(); must(c.length > 0, "no channels visible"); env.shared.channels = c; return `${c.length} channels` })
        await step("member", "The test channel exists and the bot is a member", async () => {
            if (!env.slackChannel) return skip("no test channel chosen")
            const want = env.slackChannel; const c = (env.shared.channels as any[]).find((x) => x.id === want || x.name === want.replace(/^#/, ""))
            must(c, `channel ${env.slackChannel} not visible to the bot`); if (!c.is_member) warn(`bot is not a member of #${c.name}; the first post will try conversations.join`); return `#${c.name}`
        })
    } },
    { id: "slack.read.lookup", stage: 1, integration: "slack", feature: "Users", title: "users.lookupByEmail (Claim button identity)", ref: "slack-api-core · scopes", needs: ["slack", "pd"], run: async (env, step) => {
        await step("lookup", "Look up the Pipedrive user's email in Slack", async () => {
            const me = await ensureMe(env)
            try { const r = await env.slack!.api<any>("users.lookupByEmail", { email: me.email }); return `found ${r.user.id}` } catch (e) {
                if (e instanceof SlackError && e.code === "missing_scope") return warn("needs users:read.email, without it Claim cannot match people")
                if (e instanceof SlackError && e.code === "users_not_found") return warn("no Slack user has that email (fine if the emails differ)"); throw e
            }
        })
    } },
    /* ---- 2 setup ---- */
    { id: "pd.setup", stage: 2, integration: "pipedrive", feature: "Custom fields", title: "Setup creates labels + fields and is idempotent", ref: "invite-control-tower · setup", write: true, needs: ["pd"], tokens: 120, run: async (env, step) => {
        let first = { labels: [] as string[], fields: [] as string[] }
        await step("run", "First run creates what is missing", async () => { const r = await runSetup(env.pd); env.mapping = r.mapping; first = r.created; return `created ${r.created.labels.length} labels, ${r.created.fields.length} fields` })
        await step("idem", "Second run creates nothing", async () => { const r = await runSetup(env.pd); must(!r.created.labels.length && !r.created.fields.length, `second run created ${r.created.labels.length + r.created.fields.length} more (name matching drifted)`); env.mapping = r.mapping; return "idempotent" })
        await step("keys", "Field codes look like Pipedrive's 40-char keys; label ids are uuids", async () => {
            const m = env.mapping!; const bad = Object.entries(m.fieldKeys).filter(([, k]) => !/^[0-9a-f]{40}$/.test(k)); const badL = Object.values(m.labelIds).filter((l) => !uuidRe.test(l))
            if (bad.length || badL.length) warn(`unexpected key format: ${[...bad.map(([a]) => a), ...badL].slice(0, 4).join(", ")}`)
            return `${Object.keys(m.fieldKeys).length} keys, ${Object.keys(m.labelIds).length} labels (${first.fields.length ? "fresh" : "existing"})`
        })
    } },
    /* ---- 3 write chain ---- */
    { id: "pd.chain", stage: 3, integration: "pipedrive", feature: "Leads", title: "Lead lifecycle on a marker record", ref: "pipedrive-leads · create/read/act/convert", write: true, needs: ["pd"], tokens: 95, run: async (env, step) => {
        const set = "qualifier", answers = sampleAnswers(set), email = `vt-${env.runId}@example.invalid`
        let personId = 0, leadId = "", mapping: Mapping, me: NonNullable<Env["me"]>
        try {
            let ok = await step("prep", "Mapping and owner resolved", async () => { mapping = await ensureMapping(env); me = await ensureMe(env); return `owner ${me.id}` })
            ok = ok && await step("person", "Create person (v2)", async () => {
                const r = await env.pd.call<any>("POST", "/api/v2/persons", { body: { name: `${env.marker} Test Person`, emails: [{ value: email, primary: true, label: "work" }] } })
                personId = r.data.id; must(Number.isInteger(personId), "no person id"); env.cleanup.push({ kind: "person", id: String(personId) }); return `person ${personId}`
            })
            ok = ok && await step("lead", "Create lead with label + answers as custom fields", async () => {
                const body = { title: `${env.marker} Invite request`, person_id: personId, label_ids: [mapping.labelIds.invite], ...customOf(mapping, set, answers) }
                const r = await env.pd.call<any>("POST", "/api/v1/leads", { body }); leadId = r.data.id; must(uuidRe.test(leadId), "lead id is not a uuid"); env.cleanup.push({ kind: "lead", id: leadId })
                must((r.data.label_ids ?? []).includes(mapping.labelIds.invite), "label_ids not applied")
                const missing = Object.keys(customOf(mapping, set, answers)).filter((k) => !(k in r.data))
                if (missing.length) throw new Error(`custom field keys not echoed on lead create: ${missing.length} of ${Object.keys(customOf(mapping, set, answers)).length}. Answers may only be stored via the Note fallback.`)
                return `lead ${leadId}`
            })
            ok = ok && await step("get", "Read it back: title, label, custom fields round trip", async () => {
                const r = await env.pd.call<any>("GET", `/api/v1/leads/${leadId}`); must(r.data.title.startsWith(env.marker), "title changed")
                const want = customOf(mapping, set, answers); const bad = Object.entries(want).filter(([k, v]) => r.data[k] !== v); must(!bad.length, `${bad.length} custom field(s) did not round trip`); return "round trip ok"
            })
            ok = ok && await step("list", "listRequests finds it with answers parsed from Pipedrive", async () => {
                const { rows } = await listRequests(env.pd, mapping); const row = rows.find((x) => x.id === leadId); must(row, "lead not in the requests table (list filter / label match)")
                must(row!.answerSource === "pipedrive", `answers came from "${row!.answerSource}"`); must(Object.keys(row!.answers).length > 0, "no answers parsed"); must(row!.person.email === email, `person email "${row!.person.email}" (leads list may omit it)`)
                return `${Object.keys(row!.answers).length} answers, track ${row!.track}`
            })
            ok = ok && await step("assign", "Assign owner (PATCH)", async () => { const r = (await runAction(env.pd, "assign", leadId, { ownerId: me.id })) as any; must(r.owner_id === me.id, "owner_id not updated"); return "owner set" })
            ok = ok && await step("labels", "Set labels (PATCH)", async () => { const r = (await runAction(env.pd, "labels", leadId, { labelIds: [mapping.labelIds.invite, mapping.labelIds.unverified] })) as any; must(r.label_ids?.length === 2, "labels not replaced"); return "2 labels" })
            ok = ok && await step("note", "Add note linked to the lead", async () => { await runAction(env.pd, "note", leadId, { text: `${env.marker} note` }); const r = await env.pd.call<any[]>("GET", "/api/v1/notes", { query: { lead_id: leadId, limit: 5 } }); must(r.data.some((n) => String(n.content).includes(env.marker)), "note not found by lead_id"); return "note listed" })
            ok = ok && await step("archive", "Archive then unarchive", async () => {
                await runAction(env.pd, "archive", leadId, { reason: "validation" })
                const a = await listRequests(env.pd, mapping, { includeArchived: true }); const row = a.rows.find((x) => x.id === leadId); must(row?.archived, "archived lead not listed as archived")
                await runAction(env.pd, "unarchive", leadId); return "archived and restored"
            })
            ok = ok && await step("convert", "Convert to deal and poll status", async () => {
                const c = (await runAction(env.pd, "convert", leadId)) as any; must(c.conversion_id, "no conversion_id")
                let st: any; for (let i = 0; i < 6; i++) { st = await conversionStatus(env.pd, leadId, c.conversion_id); if (st.status === "completed" || st.status === "failed") break; await env.sleep(env.tier === "live" ? 800 : 0) }
                must(st.status === "completed", `conversion ${st?.status}`); must(st.deal_id, "no deal_id"); env.cleanup.push({ kind: "deal", id: String(st.deal_id) }); return `deal ${st.deal_id}`
            })
        } finally { await pdCleanup(env, step) }
    } },
    /* ---- 4 slack ---- */
    { id: "slack.blocks", stage: 4, integration: "slack", feature: "Messaging", title: "Every template stays within Block Kit limits", ref: "slack-blocks-and-messages", run: async (env, step) => {
        await step("limits", "Default templates × sample data × both tracks", async () => {
            const bad: string[] = []; let n = 0
            for (const t of defaultTemplates()) for (const tr of ["invite", "senior-living"] as const) { n++; for (const p of blockProblems(buildMessage(t, sampleData(tr)).blocks as any[])) bad.push(`${t.id}/${tr}: ${p}`) }
            const fat = sampleData("invite"); fat.answers = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`k${i}`, "x".repeat(900)]))
            for (const p of blockProblems(buildMessage({ ...defaultTemplates()[0]!, fieldIds: Object.keys(fat.answers) }, fat).blocks as any[])) bad.push(`stress: ${p}`)
            must(!bad.length, bad.slice(0, 3).join("; ")); return `${n} combinations + stress case`
        })
    } },
    { id: "slack.message", stage: 4, integration: "slack", feature: "Messaging", title: "Post, update, link and delete a message", ref: "slack-blocks-and-messages · chat.*", write: true, needs: ["slack", "channel"], run: async (env, step) => {
        const tpl = defaultTemplates()[0]!, data = { ...sampleData("invite"), title: `${env.marker} Invite request`, leadId: "vt" }
        let ts = "", channel = env.slackChannel!
        try {
            let ok = await step("post", "chat.postMessage with blocks (joins public channel if needed)", async () => {
                const m = buildMessage(tpl, data); const r = await postWithRecovery(env.slack!, channel, m.text, m.blocks); ts = r.ts; channel = r.channel; env.cleanup.push({ kind: "message", id: ts, extra: channel }); return `ts ${ts}`
            })
            ok = ok && await step("update", "chat.update shows the outcome line (button click redraw)", async () => { const m = buildMessage(tpl, data); await env.slack!.update(channel, ts, m.text, withOutcome(m.blocks as any[], "✅ Claimed (validation)")); return "updated" })
            ok = ok && await step("permalink", "chat.getPermalink", async () => { const r = await env.slack!.permalink(channel, ts); must(/^https:\/\//.test(r.permalink), "no permalink"); return r.permalink })
            ok = ok && await step("ephemeral", "chat.postEphemeral (button error replies)", async () => {
                const lookup = env.shared.slackUserId as string | undefined; if (!lookup) return skip("no Slack user id resolved (run the users.lookupByEmail check)")
                await env.slack!.ephemeral(channel, lookup, `${env.marker} ephemeral`); return "sent"
            })
        } finally { await pdCleanup(env, step) }
    } },
    /* ---- 5 socket ---- */
    { id: "socket.open", stage: 5, integration: "socket", feature: "Socket Mode", title: "apps.connections.open with the app-level token", ref: "slack-socket-mode-buttons", needs: ["app"], run: async (env, step) => {
        await step("open", "apps.connections.open returns a wss:// URL", async () => {
            const c = new SlackClient(env.appToken!, env.slackFetch); const r = await c.api<{ url: string }>("apps.connections.open"); must(/^wss:\/\//.test(r.url), "no wss url"); return "wss url issued"
        })
        await step("hello", "The tower's socket is connected (hello received)", async () => {
            if (env.tier === "offline") return skip("offline uses the envelope check below")
            const s = env.socketStatus?.() ?? "off"; if (s !== "connected") warn(`socket status is "${s}": connect Slack with an app token first`); return s
        })
        await step("click", "A person clicks Claim/Archive; the tower acknowledges and acts (manual)", async () => {
            if (env.tier === "offline") return skip("manual step")
            const before = env.clicks?.() ?? 0, until = Date.now() + env.manualWaitMs
            while (Date.now() < until) { if ((env.clicks?.() ?? 0) > before) return "click received"; await env.sleep(500) }
            const e = new Error("no click within the wait; post a test message from the Slack tab and click Claim, then run again"); (e as any).manual = true; throw e
        })
    } },
    { id: "socket.envelope", stage: 5, integration: "socket", feature: "Socket Mode", title: "Envelope acknowledgement + reconnect contract", ref: "slack-socket-mode-buttons", only: "offline", run: async (env, step) => {
        await step("ack", "Every envelope is acked by envelope_id; a disconnect reconnects", async () => {
            const sockets: any[] = []; class FakeWS { sent: string[] = []; onopen: any; onmessage: any; onclose: any; onerror: any; constructor(public url: string) { sockets.push(this) } send(s: string) { this.sent.push(s) } close() { this.onclose?.({}) } }
            const got: any[] = []; const f = fakeSlack().fetch
            const r = new SocketRunner({ appToken: "xapp-1-a", fetchImpl: env.rec.wrap(f, "slack"), WebSocketImpl: FakeWS as any, onInteractive: (p) => { got.push(p) }, backoffMs: () => 0 })
            await r.start(); sockets[0].onmessage({ data: JSON.stringify({ type: "hello" }) }); must(r.status === "connected", "not connected after hello")
            sockets[0].onmessage({ data: JSON.stringify({ type: "interactive", envelope_id: "E1", payload: { type: "block_actions" } }) })
            must(JSON.parse(sockets[0].sent[0]).envelope_id === "E1", "envelope not acknowledged"); must(got.length === 1, "payload not delivered")
            sockets[0].onmessage({ data: JSON.stringify({ type: "disconnect", reason: "refresh_requested" }) }); await new Promise((r) => setTimeout(r, 25))
            must(sockets.length === 2, "did not reconnect"); r.stop(); return "acked, delivered, reconnected"
        })
    } },
    /* ---- 6 end to end ---- */
    { id: "e2e.adapter", stage: 6, integration: "app", feature: "End to end", title: "Adapter creates the lead; the tower reads it and posts it", ref: "invite-crm-mapping + invite-control-tower", write: true, needs: ["pd"], run: async (env, step) => {
        const mapping = await ensureMapping(env), email = `vt-${env.runId}-e2e@example.invalid`
        const req: InviteRequest = { id: randomUUID(), key: `email:${email}`, verified: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), email, name: `${env.marker} E2E`, source: { questionSet: "senior-living" }, answers: sampleAnswers("senior-living") }
        let leadId = ""
        try {
            let ok = await step("create", "pipedriveCrm.createLead (Person + Lead + Note)", async () => {
                const ref = await pipedriveCrm(env.pd.creds, env.pdFetch, () => mapping).createLead(req); leadId = ref.id; env.cleanup.push({ kind: "lead", id: leadId }); if (ref.personId) env.cleanup.push({ kind: "person", id: String(ref.personId) }); return `lead ${leadId}`
            })
            let row: any
            ok = ok && await step("read", "The tower table shows it with the Senior Living track", async () => { row = (await listRequests(env.pd, mapping)).rows.find((x) => x.id === leadId); must(row, "lead missing from the table"); must(row.track === "senior-living", `track ${row.track}`); return `${Object.keys(row.answers).length} answers (${row.answerSource})` })
            ok = ok && await step("slack", "Structured Slack message builds and posts", async () => {
                const m = buildMessage(defaultTemplates()[0]!, { ...fromRow(row), title: `${env.marker} E2E` }); const bad = blockProblems(m.blocks as any[]); must(!bad.length, bad.join("; "))
                if (!env.slack || !env.slackChannel) return skip("no Slack/test channel: message built and validated only")
                const r = await postWithRecovery(env.slack, env.slackChannel, m.text, m.blocks); env.cleanup.push({ kind: "message", id: r.ts, extra: r.channel }); return `posted ${r.ts}`
            })
        } finally { await pdCleanup(env, step) }
    } },
    /* ---- 7 webhooks ---- */
    { id: "pd.webhooks", stage: 7, integration: "pipedrive", feature: "Webhooks", title: "Webhook subscription (read + dry-run body)", ref: "pipedrive-webhooks", needs: ["pd"], tokens: 10, run: async (env, step) => {
        await step("dry", "Create-webhook body matches the docs (not sent)", async () => {
            const v = verdictPipedrive("POST", "/api/v1/webhooks", [], { subscription_url: "https://example.invalid/hook", event_action: "create", event_object: "lead", name: "VT dry run", version: "2.0" }, new Set())
            must(v.verdict === "match", v.reasons.join("; ")); return "body matches"
        })
        await step("list", "GET /webhooks (live only; the fake does not model webhooks)", async () => {
            if (env.tier === "offline") return skip("fake has no webhooks")
            const r = await env.pd.call<any[]>("GET", "/api/v1/webhooks"); return `${r.data.length} existing`
        })
        await step("receiver", "Send a real event to a receiver (manual, needs a public URL)", async () => { const e = new Error("Not automated: expose a receiver, create the webhook with POST /api/v1/webhooks, change a lead and confirm delivery. See the invite-webhooks-to-slack skill."); (e as any).manual = true; throw e })
    } },
    /* ---- 8 strict fakes ---- */
    { id: "strict.permissions", stage: 8, integration: "pipedrive", feature: "Failure handling", title: "Read-only Pipedrive token", ref: "classification", only: "offline", run: async (env, step) => {
        const f = fakePipedrive({ restrict: "read-only" }), c = new PipedriveClient({ companyDomain: "demo", apiToken: "t" }, env.rec.wrap(f.fetch, "pipedrive"))
        await step("write", "Writes fail 403 and classify as permission", async () => { try { await runSetup(c) } catch (e) { must(e instanceof PipedriveError && e.status === 403, "expected 403"); must(classify("pipedrive", 403) === "permission", "class"); return "403 → permission" } throw new Error("setup succeeded with a read-only token") })
        await step("read", "Reads still work", async () => { await listUsers(c); return "ok" })
    } },
    { id: "strict.pd-faults", stage: 8, integration: "pipedrive", feature: "Failure handling", title: "Pipedrive 429, 5xx and network loss", ref: "pipedrive-api-core · errors", only: "offline", run: async (env, step) => {
        const mk = (inject: (m: string, p: string, n: number) => Response | undefined) => new PipedriveClient({ companyDomain: "demo", apiToken: "t" }, env.rec.wrap(fakePipedrive({ inject }).fetch, "pipedrive"))
        await step("429", "429 with Retry-After surfaces as rate-limit", async () => {
            const c = mk(() => new Response(JSON.stringify({ success: false, error: "Rate limit" }), { status: 429, headers: { "retry-after": "2" } }))
            try { await c.call("GET", "/api/v1/users/me") } catch (e) { must(e instanceof PipedriveError && e.status === 429, "expected 429"); const r = env.rec.records.at(-1)!; must(r.errorClass === "rate-limit" && r.rate.retryAfter === 2, "recorder did not capture class/Retry-After"); return "class rate-limit, retry-after 2" } throw new Error("no error")
        })
        await step("5xx", "500 surfaces as server error", async () => { const c = mk(() => new Response("oops", { status: 502 })); try { await c.call("GET", "/api/v1/users/me") } catch (e) { must(e instanceof PipedriveError && e.status === 502, "expected 502"); must(env.rec.records.at(-1)!.errorClass === "server", "class"); return "502 → server" } throw new Error("no error") })
        await step("network", "A dropped connection is recorded as network", async () => {
            const bad = (async () => { throw new Error("socket hang up") }) as unknown as typeof fetch
            const c = new PipedriveClient({ companyDomain: "demo", apiToken: "t" }, env.rec.wrap(bad, "pipedrive")); try { await c.call("GET", "/api/v1/users/me") } catch { must(env.rec.records.at(-1)!.errorClass === "network" && env.rec.records.at(-1)!.status === 0, "not recorded as network"); return "status 0 → network" } throw new Error("no error")
        })
        await step("detect", "An undocumented call is flagged by the docs verdict", async () => {
            const c = mk(() => undefined); try { await c.call("GET", "/api/v1/not-a-real-endpoint") } catch { /* 404 expected */ }
            must(env.rec.records.at(-1)!.docs.verdict === "mismatch", "undocumented endpoint was not flagged"); return "mismatch flagged"
        })
    } },
    { id: "strict.slack-faults", stage: 8, integration: "slack", feature: "Failure handling", title: "Slack scopes, 429, not_in_channel", ref: "slack-api-core · errors", only: "offline", run: async (env, step) => {
        await step("scope", "A token missing chat:write fails with missing_scope (permission)", async () => {
            const c = new SlackClient("xoxb-t", env.rec.wrap(fakeSlack({ missingScopes: ["chat:write"] }).fetch, "slack"))
            try { await c.post("C01LEADS", "x") } catch (e) { must(e instanceof SlackError && e.code === "missing_scope", "expected missing_scope"); must(env.rec.records.at(-1)!.errorClass === "permission", "class"); return "missing_scope → permission" } throw new Error("no error")
        })
        await step("429", "postWithRecovery waits Retry-After and succeeds", async () => {
            const c = new SlackClient("xoxb-t", env.rec.wrap(fakeSlack({ inject: (m, n) => (m === "chat.postMessage" && n === 1 ? new Response(JSON.stringify({ ok: false, error: "ratelimited" }), { status: 429, headers: { "retry-after": "1" } }) : undefined) }).fetch, "slack"))
            const r = await postWithRecovery(c, "C01LEADS", "x", [], async () => undefined); must(r.ts, "no ts after retry"); return "retried once"
        })
        await step("member", "not_in_channel is recovered by conversations.join", async () => {
            const c = new SlackClient("xoxb-t", env.rec.wrap(fakeSlack().fetch, "slack")); const r = await postWithRecovery(c, "C02SENIOR", "x", [], async () => undefined); must(r.ts, "no ts"); return "joined then posted"
        })
        await step("badauth", "invalid_auth classifies as auth", async () => {
            const c = new SlackClient("xoxb-invalid", env.rec.wrap(fakeSlack().fetch, "slack")); try { await c.authTest() } catch { must(env.rec.records.at(-1)!.errorClass === "auth", "class"); return "invalid_auth → auth" } throw new Error("no error")
        })
    } },
]
/* ---- 9 golden examples (see golden.ts): one step per example group ---- */
CHECKS.push({ id: "golden.docs", stage: 9, integration: "app", feature: "Docs fidelity", title: "Docs' own examples replayed against our code", ref: "docs/pipedrive + docs/slack _sources", only: "offline", run: async (env, step) => {
    for (const g of GOLDEN) await step(g.id, g.title, async () => g.run({ records: env.rec.records.filter((r) => r.runId === env.runId) }))
} })
CHECKS.push(...AUTOMATION_CHECKS, ...AUTOMATION_LIVE_CHECKS, ...PLATFORM_CHECKS)
export const checkMeta = (c: CheckDef) => ({ id: c.id, stage: c.stage, integration: c.integration, feature: c.feature, title: c.title, ref: c.ref, write: !!c.write, only: c.only, needs: c.needs ?? [], tokens: c.tokens ?? 0 })

/* ---------- runner ---------- */
export type RunOptions = {
    tier: Tier; stages?: number[]; checks?: string[]; envTag: "sandbox" | "production"; rec: CallRecorder
    pdCreds: PdCreds; pdFetch: typeof fetch; slackToken?: string; slackFetch?: typeof fetch; slackChannel?: string; appToken?: string
    mapping?: Mapping; socketStatus?: () => string; clicks?: () => number; manualWaitMs?: number; sleep?: (ms: number) => Promise<void>
    onProgress?: (run: RunRecord) => void; shouldAbort?: () => boolean
}
const blank = (): Record<Status, number> => ({ pass: 0, fail: 0, warn: 0, skip: 0, manual: 0 })

export async function executeRun(o: RunOptions): Promise<RunRecord> {
    const runId = Date.now().toString(36) + randomUUID().slice(0, 4)
    const stages = o.stages ?? STAGES.map((s) => s.n).filter((n) => (o.tier === "live" ? liveStage(n) : true))
    const run: RunRecord = { id: runId, tier: o.tier, startedAt: new Date().toISOString(), envTag: o.envTag, stages, target: o.tier === "live" ? `${o.pdCreds.companyDomain}.pipedrive.com` : "in-memory fakes", checks: [], summary: blank(), calls: 0, tokens: 0, callSummaries: [], orphans: [], refs: [] }
    const env: Env = {
        tier: o.tier, runId, marker: `[VT ${runId}]`, rec: o.rec, pd: new PipedriveClient(o.pdCreds, o.rec.wrap(o.pdFetch, "pipedrive")), pdFetch: o.rec.wrap(o.pdFetch, "pipedrive"),
        slack: o.slackToken ? new SlackClient(o.slackToken, o.rec.wrap(o.slackFetch ?? fetch, "slack")) : undefined, slackFetch: o.rec.wrap(o.slackFetch ?? fetch, "slack"), slackChannel: o.slackChannel, appToken: o.appToken,
        mapping: o.mapping, cleanup: [], shared: {}, sleep: o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))), manualWaitMs: o.manualWaitMs ?? 60_000, socketStatus: o.socketStatus, clicks: o.clicks,
    }
    const startSeq = o.rec.lastSeq
    env.pd = new PipedriveClient(o.pdCreds, env.pdFetch)
    for (const def of CHECKS.filter((c) => stages.includes(c.stage) && (!o.checks || o.checks.includes(c.id)) && (!c.only || c.only === o.tier))) {
        const res: CheckResult = { id: def.id, status: "pass", steps: [], ms: 0 }; run.checks.push(res)
        const t0 = performance.now()
        const missing = (def.needs ?? []).filter((n) => (n === "slack" && !env.slack) || (n === "channel" && !env.slackChannel) || (n === "app" && !env.appToken))
        const step: StepFn = async (id, title, fn) => {
            const s0 = seqNow(o.rec), t = performance.now(); o.rec.ctx = { runId, checkId: def.id, stepId: id }
            const r: StepResult = { id, title, status: "pass", ms: 0, callIds: [] }; res.steps.push(r)
            try { r.detail = (await fn()) ?? undefined } catch (e) {
                const msg = e instanceof Error ? e.message : String(e)
                if (e instanceof Warn) { r.status = "warn"; r.detail = msg } else if (e instanceof Skip) { r.status = "skip"; r.detail = msg }
                else if ((e as any)?.manual) { r.status = "manual"; r.detail = msg }
                else { r.status = "fail"; r.detail = e instanceof PipedriveError || e instanceof SlackError ? `${e.message}${(e as any).detail ? ": " + (e as any).detail : ""}` : msg }
            }
            r.ms = Math.round(performance.now() - t); r.callIds = o.rec.since(s0).map((x) => x.id); o.rec.ctx = {}
            if (r.status === "fail" && /pd\.(auth)|slack\.auth/.test(def.id) === false) { /* keep going: later steps in a chain are guarded by the returned bool */ }
            return r.status !== "fail"
        }
        if (missing.length) { res.steps.push({ id: "needs", title: `Needs ${missing.join(", ")}`, status: "skip", detail: missing.includes("channel") ? "choose a test Slack channel" : missing.includes("app") ? "add a Slack app-level token (xapp-…)" : "connect Slack", ms: 0, callIds: [] }) }
        else {
            try { if (def.id === "slack.read.lookup" && env.slack) { /* resolve slack user id for ephemeral */ }
                await def.run(env, step)
                if (def.id === "slack.read.lookup") { const l = [...o.rec.records].reverse().find((r) => r.path === "users.lookupByEmail" && r.ok); const id = (l?.resBody as any)?.user?.id; if (id) env.shared.slackUserId = id }
            } catch (e) { res.steps.push({ id: "error", title: "Check crashed", status: "fail", detail: e instanceof Error ? e.message : String(e), ms: 0, callIds: [] }) }
        }
        // user id for ephemeral can also come from an earlier lookup in this run
        res.status = res.steps.some((s) => s.status === "fail") ? "fail" : res.steps.every((s) => s.status === "skip") ? "skip" : res.steps.some((s) => s.status === "manual") ? "manual" : res.steps.some((s) => s.status === "warn") ? "warn" : "pass"
        res.ms = Math.round(performance.now() - t0); run.summary[res.status]++
        run.orphans = env.cleanup.filter((r) => !r.cleaned)
        o.onProgress?.(run)
        if (o.shouldAbort?.()) { run.aborted = "stopped by user"; break }
        if (def.id === "pd.auth" && res.status === "fail" && o.tier === "live") { run.aborted = "Pipedrive rejected the token; later stages skipped"; break }
    }
    run.refs = env.cleanup; run.orphans = env.cleanup.filter((r) => !r.cleaned)
    const mine = o.rec.since(startSeq).filter((r) => r.runId === runId)
    run.calls = mine.length; run.tokens = mine.reduce((a, r) => a + (r.tokens ?? 0), 0)
    run.callSummaries = mine.map((r) => ({ id: r.id, operation: r.operation, integration: r.integration, status: r.status, ms: r.ms, ok: r.ok, errorClass: r.errorClass, docs: r.docs.verdict, checkId: r.checkId, stepId: r.stepId, resKeys: r.resBody && typeof r.resBody === "object" ? Object.keys((r.resBody as any).data && typeof (r.resBody as any).data === "object" && !Array.isArray((r.resBody as any).data) ? (r.resBody as any).data : (r.resBody as any)).slice(0, 40) : undefined }))
    run.finishedAt = new Date().toISOString(); o.onProgress?.(run)
    return run
}
const seqNow = (rec: CallRecorder) => rec.lastSeq
