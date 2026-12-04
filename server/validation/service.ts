/* Validation service: runs the suite offline (fakes) or live (gated), keeps the last 20 runs, and derives the
   assumptions ledger, capability matrix, fake-vs-live comparison, fixtures and the orphan sweeper. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fakePipedrive } from "../tower/fake-pipedrive.ts"
import { fakeSlack } from "../tower/fake-slack.ts"
import { PipedriveClient, PipedriveError } from "../tower/pipedrive.ts"
import type { Tower } from "../tower/service.ts"
import { maskPII, redact, type CallRecord } from "./recorder.ts"
import { callsToCurl, toJson, toMarkdown } from "./report.ts"
import { CHECKS, STAGES, checkMeta, executeRun, liveStage, type Ref, type RunRecord, type Status, type Tier } from "./suite.ts"

export const ASSUMPTIONS: { id: string; text: string; source: string; checks: string[]; liveOnly?: boolean }[] = [
    { id: "A1", text: "API token + company domain authenticate against GET /users/me", source: "pipedrive-api-core", checks: ["pd.auth"] },
    { id: "A2", text: "Responses carry x-daily-requests-left / x-ratelimit-* headers", source: "pipedrive-api-core", checks: ["pd.auth"], liveOnly: true },
    { id: "A3", text: "Leads list paginates with start/limit and additional_data.more_items_in_collection", source: "pipedrive-leads", checks: ["pd.read.leads"] },
    { id: "A4", text: "dealFields v2 pages by cursor; custom field codes are 40-char hashes", source: "pipedrive-leads", checks: ["pd.read.fields", "pd.setup"] },
    { id: "A5", text: "Setup is idempotent (names match on re-run)", source: "invite-control-tower", checks: ["pd.setup"] },
    { id: "A6", text: "Lead create accepts custom-field keys inherited from Deal fields, and echoes them", source: "pipedrive-leads", checks: ["pd.chain"], liveOnly: true },
    { id: "A7", text: "Lead PATCH (owner, labels, archive) works and listRequests reflects it", source: "pipedrive-leads", checks: ["pd.chain"] },
    { id: "A8", text: "Convert to deal is async: status poll returns completed with a deal_id", source: "pipedrive-leads", checks: ["pd.chain"] },
    { id: "A9", text: "Marker records can be deleted (lead, deal, person) so tests leave nothing behind", source: "pipedrive-leads", checks: ["pd.chain"] },
    { id: "A10", text: "Every template fits Block Kit limits (50 blocks, field/section sizes, button value)", source: "slack-blocks-and-messages", checks: ["slack.blocks"] },
    { id: "A11", text: "chat.postMessage / update / getPermalink / delete work for the bot in the channel", source: "slack-api-core", checks: ["slack.message"] },
    { id: "A12", text: "users:read.email is granted, so Claim can match Slack users to Pipedrive users", source: "slack-api-core", checks: ["slack.read.lookup"], liveOnly: true },
    { id: "A13", text: "Socket Mode: app token opens a wss URL, envelopes are acked, disconnect reconnects", source: "slack-socket-mode-buttons", checks: ["socket.open", "socket.envelope"] },
    { id: "A14", text: "A real button click reaches the tower and updates Pipedrive + the message", source: "slack-socket-mode-buttons", checks: ["socket.open"], liveOnly: true },
    { id: "A15", text: "Adapter-created leads are read back as the right track with answers", source: "invite-crm-mapping", checks: ["e2e.adapter"] },
    { id: "A16", text: "Rate-limit, 5xx, scope and network failures are classified and recovered", source: "pipedrive-api-core, slack-api-core", checks: ["strict.permissions", "strict.pd-faults", "strict.slack-faults"] },
    { id: "A17", text: "Webhook create body matches the v2 reference", source: "pipedrive-webhooks", checks: ["pd.webhooks"] },
]

const worst = (xs: Status[]): Status | undefined => (!xs.length ? undefined : (["fail", "manual", "warn", "pass", "skip"] as Status[]).find((s) => xs.includes(s)))

export class ValidationService {
    runs: RunRecord[] = []
    current?: RunRecord
    private abort = false
    constructor(private t: Tower, private file?: string, private fixtureDir = join(process.cwd(), "test/fixtures/live"), private spacingMs = 120) {
        if (file && existsSync(file)) { try { this.runs = JSON.parse(readFileSync(file, "utf8")) } catch { /* ignore */ } }
    }
    private persist() { if (!this.file) return; mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file, JSON.stringify(this.runs.slice(0, 20)), { mode: 0o600 }) }
    get rec() { return this.t.recorder }

    state() {
        const pd = this.t.pdView(), sl = this.t.slackView()
        return {
            envTag: this.t.envTag, pipedrive: { connected: pd.connected, demo: pd.demo, live: pd.live, domain: pd.domain }, slack: { connected: sl.connected, demo: sl.demo, live: sl.live }, appToken: !!this.t.appToken(),
            liveReady: this.t.pdLive(), running: this.current ? { id: this.current.id, tier: this.current.tier, done: this.current.checks.length } : null,
            runs: this.runs.map((r) => ({ id: r.id, tier: r.tier, startedAt: r.startedAt, envTag: r.envTag, summary: r.summary, calls: r.calls, tokens: r.tokens, orphans: r.orphans.length, target: r.target })),
            budget: { dailyLeft: this.t.pd?.meter.dailyLeft ?? null },
        }
    }
    catalog() {
        const last = (tier: Tier, id: string) => { const r = this.runs.find((x) => x.tier === tier && x.checks.some((c) => c.id === id)); return r?.checks.find((c) => c.id === id) }
        return {
            stages: STAGES,
            checks: CHECKS.map((c) => ({ ...checkMeta(c), offline: c.only === "live" ? undefined : last("offline", c.id)?.status ?? null, live: c.only === "offline" ? undefined : last("live", c.id)?.status ?? null })),
            assumptions: ASSUMPTIONS.map((a) => {
                const off = worst(a.checks.map((id) => last("offline", id)?.status).filter(Boolean) as Status[]), live = worst(a.checks.map((id) => last("live", id)?.status).filter(Boolean) as Status[])
                const status = live === "pass" || live === "warn" ? "confirmed-live" : live === "fail" ? "contradicted-live" : !a.liveOnly && off === "pass" ? "contract-checked" : "unverified"
                return { ...a, offline: off ?? null, live: live ?? null, status }
            }),
        }
    }
    /** Features × (offline, live): worst status over the checks in that feature. */
    capabilities() {
        const cat = this.catalog(), byFeature = new Map<string, { feature: string; integration: string; checks: string[]; offline: Status[]; live: Status[] }>()
        for (const c of cat.checks) {
            const k = `${c.integration}:${c.feature}`; const e = byFeature.get(k) ?? { feature: c.feature, integration: c.integration, checks: [], offline: [], live: [] }
            e.checks.push(c.id); if (c.offline) e.offline.push(c.offline); if (c.live) e.live.push(c.live); byFeature.set(k, e)
        }
        return [...byFeature.values()].map((e) => ({ feature: e.feature, integration: e.integration, checks: e.checks, offline: worst(e.offline) ?? null, live: worst(e.live) ?? null }))
    }

    /** Safety gates for a live run. Throws a plain message the UI shows verbatim. */
    gate(o: { stages?: number[]; checks?: string[]; confirm?: { domain?: string; production?: boolean } }) {
        if (!this.t.pdLive() || !this.t.pd) throw new Error("Live runs need real Pipedrive credentials. Connect with a company domain and API token (demo data is offline only).")
        const domain = this.t.pd.creds.companyDomain
        if (o.confirm?.domain?.trim().toLowerCase() !== domain.toLowerCase()) throw new Error(`Type the company domain "${domain}" to confirm that this run writes marker records to that account.`)
        if (this.t.envTag === "production" && !o.confirm?.production) throw new Error("This account is tagged production. Confirm again, or reconnect it tagged sandbox. Marker records are cleaned up, but setup stages create labels and custom fields.")
        const stages = o.stages ?? STAGES.map((s) => s.n).filter(liveStage)
        const est = CHECKS.filter((c) => stages.includes(c.stage) && (!o.checks || o.checks.includes(c.id)) && c.only !== "offline").reduce((a, c) => a + (c.tokens ?? 0), 0)
        const left = this.t.pd.meter.dailyLeft
        if (left != null && est > left * 0.1) throw new Error(`Estimated ${est} tokens is more than 10% of today's remaining budget (${left}). Run fewer stages or wait for the reset.`)
        return { est }
    }

    async run(o: { tier: Tier; stages?: number[]; checks?: string[]; slackChannel?: string; confirm?: { domain?: string; production?: boolean }; manualWaitMs?: number }): Promise<RunRecord> {
        if (this.current) throw new Error("A run is already in progress.")
        this.abort = false
        const live = o.tier === "live"
        if (live) this.gate(o)
        let opts
        if (live) {
            const t = this.t
            // Burst guard: space calls out so a run never trips the per-token 2-second burst limit.
            let last = 0; const real = t.fetchImpl()
            const spaced = (async (u: string, i?: RequestInit) => { const w = this.spacingMs - (Date.now() - last); if (w > 0) await new Promise((r) => setTimeout(r, w)); last = Date.now(); return real(u, i) }) as unknown as typeof fetch
            opts = { pdCreds: t.pd!.creds, pdFetch: spaced, slackToken: t.slackLive() ? t.slack!.token : undefined, slackFetch: spaced, slackChannel: o.slackChannel, appToken: t.appToken(), mapping: t.s.mapping, socketStatus: () => t.socketStatus, clicks: () => t.clicks, manualWaitMs: o.manualWaitMs }
        } else {
            const pd = fakePipedrive(), sl = fakeSlack()
            opts = { pdCreds: { companyDomain: "demo", apiToken: "demo-token" }, pdFetch: pd.fetch, slackToken: "xoxb-demo", slackFetch: sl.fetch, slackChannel: "C01LEADS", appToken: "xapp-demo", sleep: async () => undefined }
        }
        const run = await executeRun({ ...opts, tier: o.tier, stages: o.stages, checks: o.checks, envTag: live ? this.t.envTag : "sandbox", rec: this.rec, shouldAbort: () => this.abort, onProgress: (r) => { this.current = r } })
        this.current = undefined
        this.runs.unshift(run); this.runs.length = Math.min(this.runs.length, 20); this.persist()
        return run
    }
    stop() { this.abort = true }
    get(id: string) { return this.runs.find((r) => r.id === id) ?? (this.current?.id === id ? this.current : undefined) }

    calls(f: { runId?: string; integration?: string; status?: "ok" | "error"; checkId?: string; since?: number; limit?: number }): CallRecord[] {
        let r = this.rec.records
        if (f.runId) r = r.filter((x) => x.runId === f.runId); if (f.integration) r = r.filter((x) => x.integration === f.integration)
        if (f.checkId) r = r.filter((x) => x.checkId === f.checkId); if (f.status) r = r.filter((x) => (f.status === "ok") === x.ok)
        if (f.since) r = r.filter((x) => x.seq > f.since!)
        return r.slice(-(f.limit ?? 500))
    }
    export(format: "md" | "json" | "curl", o: { runId?: string; mask: boolean; onlyFailures?: boolean }) {
        const run = (o.runId ? this.get(o.runId) : this.runs[0]) ?? undefined
        const calls = run ? this.rec.records.filter((r) => r.runId === run.id) : this.rec.records.slice(-200)
        const domain = this.t.pd?.creds.companyDomain
        if (format === "curl") return { type: "text/plain", body: callsToCurl(o.onlyFailures ? calls.filter((c) => !c.ok) : calls, domain) }
        if (!run) throw new Error("No run to export yet.")
        return format === "json" ? { type: "application/json", body: toJson(run, calls, o.mask) } : { type: "text/markdown", body: toMarkdown(run, calls, { mask: o.mask, onlyFailures: o.onlyFailures, domain }) }
    }

    /** Fake-vs-live: per check status parity, plus response field differences per operation. */
    compare() {
        const off = this.runs.find((r) => r.tier === "offline"), live = this.runs.find((r) => r.tier === "live")
        if (!off || !live) return { ready: false as const, have: { offline: !!off, live: !!live } }
        const checks = CHECKS.filter((c) => !c.only).map((c) => {
            const a = off.checks.find((x) => x.id === c.id), b = live.checks.find((x) => x.id === c.id)
            const bad = b?.steps.find((s) => s.status === "fail" || s.status === "warn")
            return { id: c.id, offline: a?.status ?? null, live: b?.status ?? null, same: !!a && !!b && a.status === b.status, note: bad ? `${bad.id}: ${bad.detail ?? ""}` : "" }
        })
        const keys = (r: RunRecord) => { const m = new Map<string, Set<string>>(); for (const c of r.callSummaries) if (c.operation && c.resKeys) { const s = m.get(c.operation) ?? new Set(); c.resKeys.forEach((k) => s.add(k)); m.set(c.operation, s) } return m }
        const ko = keys(off), kl = keys(live), shapes: { operation: string; onlyLive: string[]; onlyFake: string[] }[] = []
        for (const [op, lk] of kl) { const fk = ko.get(op); if (!fk) continue; const onlyLive = [...lk].filter((k) => !fk.has(k) && !/^[0-9a-f]{40}$/.test(k)), onlyFake = [...fk].filter((k) => !lk.has(k)); if (onlyLive.length || onlyFake.length) shapes.push({ operation: op, onlyLive, onlyFake }) }
        return { ready: true as const, offlineRun: off.id, liveRun: live.id, checks, shapes }
    }
    /** Promote one recorded live response into a contract-test fixture (tokens redacted, emails/phones masked). */
    promote(callId: string) {
        const r = this.rec.records.find((x) => x.id === callId); if (!r) throw new Error("Call not found (the recorder keeps the last 3000).")
        if (!r.ok) throw new Error("Only successful calls can become fixtures.")
        mkdirSync(this.fixtureDir, { recursive: true })
        const name = `${r.integration}-${r.method}-${r.path}`.replace(/[^A-Za-z0-9.]+/g, "_").replace(/_+$/, "") + ".json"
        const body = maskPII(redact({ operation: r.operation, method: r.method, path: r.path, status: r.status, request: r.reqBody, response: r.resBody, promotedFrom: r.at }))
        writeFileSync(join(this.fixtureDir, name), JSON.stringify(body, null, 2)); return { file: `test/fixtures/live/${name}` }
    }
    /** Find (and optionally delete) leftovers titled "[VT …]" in Pipedrive, plus tracked Slack messages from past runs. */
    async sweep(o: { dryRun: boolean; confirm?: { domain?: string } }) {
        if (!this.t.pdLive() || !this.t.pd) throw new Error("Sweeping needs real Pipedrive credentials.")
        const pd = new PipedriveClient(this.t.pd.creds, this.rec.wrap(this.t.fetchImpl(), "pipedrive"))
        if (!o.dryRun && o.confirm?.domain?.trim().toLowerCase() !== pd.creds.companyDomain.toLowerCase()) throw new Error(`Type the company domain "${pd.creds.companyDomain}" to confirm deletion.`)
        const found: Ref[] = []
        for (const path of ["/api/v1/leads", "/api/v1/leads/archived"]) {
            let start = 0
            for (;;) { const r = await pd.call<any[]>("GET", path, { query: { limit: 100, start } }); for (const l of r.data ?? []) if (String(l.title).startsWith("[VT ")) found.push({ kind: "lead", id: l.id }); if (!r.extra?.more_items_in_collection) break; start += 100 }
        }
        let cursor: string | undefined
        do { const r = await pd.call<any[]>("GET", "/api/v2/persons", { query: { limit: 500, cursor } }); for (const p of r.data ?? []) if (String(p.name).startsWith("[VT ")) found.push({ kind: "person", id: String(p.id) }); cursor = r.extra?.next_cursor ?? undefined } while (cursor)
        const slack = this.runs.flatMap((r) => r.orphans.filter((x) => x.kind === "message"))
        const deleted: Ref[] = [], failed: { ref: Ref; error: string }[] = []
        if (!o.dryRun) {
            for (const r of found) { try { await pd.call("DELETE", r.kind === "lead" ? `/api/v1/leads/${r.id}` : `/api/v2/persons/${r.id}`); deleted.push(r) } catch (e) { failed.push({ ref: r, error: e instanceof PipedriveError ? `${e.status} ${e.detail}` : String(e) }) } }
            for (const r of slack) { try { await this.t.slack?.delete(r.extra!, r.id); deleted.push(r) } catch (e) { failed.push({ ref: r, error: String(e) }) } }
            for (const run of this.runs) run.orphans = run.orphans.filter((x) => !deleted.some((d) => d.id === x.id)); this.persist()
        }
        return { dryRun: o.dryRun, found: [...found, ...slack], deleted, failed }
    }
}
