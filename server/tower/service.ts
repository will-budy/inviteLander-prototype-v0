/* The control tower: Pipedrive connection + setup + reading/acting on invite requests, and Slack apps (channels,
   templates, rules, deliveries, button actions). Credentials live in server memory; with "remember" they are also written
   to a git-ignored local file. Nothing here is exposed beyond localhost (see routes.ts). */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { QUESTION_SETS, describeAnswer, getQuestionSet } from "../../shared/forms.ts"
import { pipedriveCrm } from "../adapters/pipedrive.ts"
import type { Crm, InviteRequest, Store } from "../types.ts"
import { fakePipedrive } from "./fake-pipedrive.ts"
import { fakeSlack } from "./fake-slack.ts"
import { buildMessage, defaultTemplates, fromInvite, fromRow, sampleData, withOutcome, type NotifyData, type Template } from "./messages.ts"
import { ACTIONS, PipedriveClient, PipedriveError, actionCatalog, fieldSpecs, listRequests, listUsers, runAction, runSetup, type ActionKey, type Mapping, type PdUser, type RequestRow } from "./pipedrive.ts"
import { SlackClient, SlackError, postWithRecovery, type SlackChannel } from "./slack.ts"
import { Automation, defaultAuto, defaultRouting, type AutoState, type RepeatPolicy, type Routing } from "./automation.ts"
import { SocketRunner, type SocketStatus } from "./socket.ts"
import { CallRecorder } from "../validation/recorder.ts"
import type { Db } from "../db/db.ts"
import { open as openSecret, seal } from "../secrets.ts"
import { Db as DbClass } from "../db/db.ts"
import { JobQueue, classifyFailure } from "../outbox.ts"
import { metrics } from "../metrics.ts"
import type { Runtime } from "../worker.ts"
import { Lifecycle, defaultLifecycle, type State } from "./lifecycle.ts"
import { Privacy } from "../privacy.ts"
import { ConfigService } from "./config.ts"
import type { Messenger } from "../messenger.ts"
import { Ownership, defaultOwnership, type LeadFacts } from "./ownership.ts"
import { domainOf, pipedriveRefresh, type AppCreds, type PdOAuth } from "../oauth.ts"

export type Rule = { id: string; name: string; enabled: boolean; events: ("new" | "updated")[]; tracks: ("invite" | "senior-living")[]; verifiedOnly: boolean; channel: string; channelName: string; templateId: string; routing?: Routing; repeat?: RepeatPolicy }
export type Delivery = { id: string; at: string; kind: "message" | "action"; ruleId?: string; ruleName?: string; channel: string; channelName: string; leadId?: string; title: string; status: "sent" | "failed" | "queued"; jobKey?: string; error?: string; attempts: number; ts?: string; permalink?: string; templateId?: string; data?: NotifyData
    purpose?: "channel" | "dm" | "repeat" | "reminder" | "digest" | "pipedrive"; threadTs?: string; recipient?: string; mention?: string; note?: string; blocks?: unknown[]; text?: string }

type Persisted = {
    templates: Template[]; rules: Rule[]; deliveries: Delivery[]; mapping?: Mapping; forwardSubmissions: boolean; remember: boolean; auto?: AutoState
    pd?: { companyDomain: string; apiToken: string; demo: boolean; oauth?: PdOAuth }; slack?: { botToken: string; appToken?: string; signingSecret?: string; demo: boolean }
}
const DEFAULT_RULE_ID = "default-leads"
const id = () => crypto.randomUUID().slice(0, 8)

export class Tower {
    s: Persisted = { templates: defaultTemplates(), rules: [], deliveries: [], forwardSubmissions: false, remember: false }
    pd?: PipedriveClient; pdDemo?: ReturnType<typeof fakePipedrive>; pdMe?: { id?: number; name: string; email: string; company?: string }
    slack?: SlackClient; slackDemo?: ReturnType<typeof fakeSlack>; slackInfo?: { team: string; bot: string }; socket?: SocketRunner; socketStatus: SocketStatus = "off"
    users: PdUser[] = []
    automation: Automation
    ownership: Ownership
    lifecycle: Lifecycle
    privacy: Privacy
    config: ConfigService
    messenger?: Messenger
    /** Public base URL of this deployment (status links, provider callbacks) */
    publicUrl?: string
    now = () => Date.now()
    /** Every Pipedrive/Slack call made through the tower (and the validation suite) is recorded here. */
    recorder = new CallRecorder()
    envTag: "sandbox" | "production" = "production"
    socketLog: { at: string; event: string }[] = []

    private dlvJson = new Map<string, string>()
    /** Set by the poller when its cursor/snapshots changed, so save() does not re-serialize them every time. */
    pollDirty = false
    /** Always present: state may live in the file/memory, but the outbox, events and audit tables need a database. */
    readonly db: Db
    readonly queue: JobQueue
    runtime?: Runtime; health?: import("../health.ts").Health
    attachRuntime(r: Runtime) { this.runtime = r }
    private pendingPoll?: NonNullable<Persisted["auto"]>["poll"]
    /** `db` = durable SQLite state (preferred). `file` = the older single-JSON-file mode (still used by tests). `legacyFile` is imported into an empty db once. */
    constructor(private o: { store: Store; file?: string; db?: Db; queue?: JobQueue; legacyFile?: string; key?: Buffer; fetchImpl?: typeof fetch; WebSocketImpl?: any; /** Pipedrive OAuth app, needed to refresh tokens */ pdApp?: AppCreds; /** fallback Slack signing secret (env) */ slackSigningSecret?: string; messenger?: Messenger; publicUrl?: string } ) {
        this.db = o.db ?? new DbClass(":memory:"); this.queue = o.queue ?? new JobQueue(this.db, () => this.now())
        if (o.db) this.loadDb()
        else if (o.file && existsSync(o.file)) { try { this.s = { ...this.s, ...JSON.parse(readFileSync(o.file, "utf8")) } } catch { /* corrupt file: start fresh */ } }
        const d = defaultAuto(), a = this.s.auto ?? d
        this.s.auto = { ...d, ...a, alerts: { ...d.alerts, ...a.alerts }, limits: { ...d.limits, ...a.limits }, reminders: { ...d.reminders, ...a.reminders }, digest: { ...d.digest, ...a.digest }, events: { ...d.events, ...a.events, poll: { ...d.events.poll, ...a.events?.poll } } }
        if (this.pendingPoll) this.s.auto = { ...this.s.auto!, poll: this.pendingPoll }
        this.s.auto.ownership = { ...defaultOwnership(), ...this.s.auto.ownership }
        this.ownership = new Ownership({ state: () => this.s.auto!.ownership, users: () => this.users, defaultId: () => this.automation.defaultOwner().id, now: () => this.now(), save: () => this.save(),
            loads: async () => { const { rows } = await this.requests(); const m: Record<number, number> = {}; for (const r of rows) if (!r.archived && r.ownerId != null) m[r.ownerId] = (m[r.ownerId] ?? 0) + 1; return m } })
        this.s.auto.lifecycle = { ...defaultLifecycle(), ...this.s.auto.lifecycle, confirmation: { ...defaultLifecycle().confirmation, ...this.s.auto.lifecycle?.confirmation }, invite: { ...defaultLifecycle().invite, ...this.s.auto.lifecycle?.invite } }
        this.s.auto.privacy = { ...this.s.auto.privacy, retentionDays: this.s.auto.privacy?.retentionDays ?? 0 }
        this.messenger = o.messenger; this.publicUrl = o.publicUrl
        this.lifecycle = new Lifecycle(this); this.privacy = new Privacy(this, o.store); this.config = new ConfigService(this)
        this.automation = new Automation(this)
    }
    private loadDb() {
        const db = this.o.db!, saved = db.kvGet<Partial<Persisted>>("tower.settings")
        if (saved) this.s = { ...this.s, ...saved }
        else if (this.o.legacyFile && existsSync(this.o.legacyFile)) { try { this.s = { ...this.s, ...JSON.parse(readFileSync(this.o.legacyFile, "utf8")) } } catch { /* corrupt legacy file */ } }
        const creds = db.kvGet<string>("tower.creds")
        if (creds) { try { const c = JSON.parse(this.o.key ? openSecret(creds, this.o.key) : creds) as Pick<Persisted, "pd" | "slack">; this.s.pd = c.pd; this.s.slack = c.slack } catch { /* unreadable creds (wrong key): connect again */ } }
        const poll = db.kvGet<NonNullable<Persisted["auto"]>["poll"]>("tower.poll"); if (poll) { if (this.s.auto) this.s.auto = { ...this.s.auto, poll }; else this.pendingPoll = poll }
        this.s.deliveries = db.all<{ json: string }>("SELECT json FROM deliveries ORDER BY seq DESC LIMIT 1000").map((r) => JSON.parse(r.json) as Delivery)
        for (const d of this.s.deliveries) this.dlvJson.set(d.id, JSON.stringify(d))
        if (!saved && this.o.legacyFile) queueMicrotask(() => this.save())   // first boot after migration: persist the imported state
    }
    private saveDb() {
        const db = this.o.db!, { pd, slack, deliveries, auto, ...rest } = this.s
        db.tx(() => {
            const a = auto ? { ...auto, poll: undefined, events: { ...auto.events, webhook: { ...auto.events.webhook, password: this.s.remember ? auto.events.webhook.password : undefined } } } : undefined
            db.kvSet("tower.settings", { ...rest, auto: a })
            if (auto?.poll && this.pollDirty) { db.kvSet("tower.poll", auto.poll); this.pollDirty = false }
            if (this.s.remember && (pd || slack)) { const j = JSON.stringify({ pd, slack }); db.kvSet("tower.creds", this.o.key ? seal(j, this.o.key) : j) } else db.kvDel("tower.creds")
            for (const d of deliveries) {
                const j = JSON.stringify(d); if (this.dlvJson.get(d.id) === j) continue
                db.run("INSERT INTO deliveries (id, at, lead_id, purpose, status, json) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, json = excluded.json", d.id, d.at, d.leadId ?? null, d.purpose ?? "channel", d.status, j)
                this.dlvJson.set(d.id, j)
            }
        })
        if (this.dlvJson.size > 3000) { const live = new Set(deliveries.map((d) => d.id)); for (const k of this.dlvJson.keys()) if (!live.has(k)) this.dlvJson.delete(k) }
    }
    save() {
        if (this.o.db) return this.saveDb()
        if (!this.o.file) return
        const { pd, slack, ...rest } = this.s
        let out: Persisted = this.s.remember ? this.s : (rest as Persisted)
        // The webhook receiver's basic-auth password is a credential: it only reaches disk when the user chose "remember".
        if (!this.s.remember && out.auto?.events.webhook.password) out = { ...out, auto: { ...out.auto, events: { ...out.auto.events, webhook: { ...out.auto.events.webhook, password: undefined } } } }
        mkdirSync(dirname(this.o.file), { recursive: true }); writeFileSync(this.o.file, JSON.stringify(out, null, 1), { mode: 0o600 })
    }
    private fx(): typeof fetch { return this.o.fetchImpl ?? fetch }
    fetchImpl(): typeof fetch { return this.fx() }
    get stateFile() { return this.o.file }
    appToken() { return this.s.slack?.appToken }
    clicks = 0

    /* ---------- Pipedrive ---------- */
    async connectPipedrive(a: { demo?: boolean; companyDomain?: string; apiToken?: string; oauth?: PdOAuth; remember?: boolean; forward?: boolean; env?: "sandbox" | "production" }) {
        let client: PipedriveClient
        if (a.demo) { this.pdDemo = fakePipedrive(); client = new PipedriveClient({ companyDomain: "demo", apiToken: "demo-token" }, this.recorder.wrap(this.pdDemo.fetch, "pipedrive")) }
        else {
            const domain = String(a.oauth ? domainOf(a.oauth.apiDomain) : a.companyDomain ?? "").trim().replace(/^https?:\/\//, "").replace(/\.pipedrive\.com.*$/, "")
            if (!/^[a-z0-9-]{1,63}$/i.test(domain)) throw new Error("Company domain looks wrong. Use the part before .pipedrive.com (e.g. acme).")
            if (!a.oauth && !a.apiToken?.trim()) throw new Error("API token is required.")
            this.pdDemo = undefined; client = new PipedriveClient({ companyDomain: domain, apiToken: a.oauth ? "" : a.apiToken!.trim(), oauth: a.oauth }, this.recorder.wrap(this.fx(), "pipedrive"))
            if (a.oauth) {
                const app = this.o.pdApp; if (app) client.refresher = (rt) => pipedriveRefresh(app, rt, this.fx())
                client.onTokens = (n) => { if (this.s.pd) { this.s.pd.oauth = n; this.save() } }
            }
        }
        const me = (await client.call<{ id?: number; name: string; email: string; company_name?: string }>("GET", "/api/v1/users/me")).data // proves token + domain
        this.pd = client; this.pdMe = { id: me.id, name: me.name, email: me.email, company: me.company_name }
        this.envTag = a.demo ? "sandbox" : a.env === "sandbox" ? "sandbox" : "production"
        this.s.pd = { companyDomain: client.creds.companyDomain, apiToken: client.creds.apiToken, demo: !!a.demo, oauth: client.creds.oauth }
        this.s.remember = !!a.remember; this.s.forwardSubmissions = a.demo ? true : !!a.forward
        this.users = await listUsers(client); this.syncAllowedKeys()
        if (a.demo) { await this.setup(); await this.seedDemo() } else if (this.s.mapping) { /* reuse saved mapping */ }
        this.save()
        return this.pdView()
    }
    disconnectPipedrive() { this.pd = undefined; this.pdDemo = undefined; this.pdMe = undefined; delete this.s.pd; this.save() }
    async setup() {
        if (!this.pd) throw new Error("Connect Pipedrive first.")
        const r = await runSetup(this.pd); this.s.mapping = r.mapping; this.syncAllowedKeys(); this.save(); return r.created
    }
    /** Custom-field keys are account-specific, so the docs verdict must not flag them as undocumented body fields. */
    syncAllowedKeys() { this.recorder.allowExtraKeys = new Set(Object.values(this.s.mapping?.fieldKeys ?? {})) }
    pdLive() { return !!this.pd && !this.pdDemo }
    slackLive() { return !!this.slack && !this.slackDemo }
    private async seedDemo() {
        const crm = this.dynamicCrm(undefined as never), at = new Date().toISOString()
        const mk = (key: string, set: string, answers: Record<string, unknown>, extra: Partial<InviteRequest> = {}): InviteRequest => ({ id: crypto.randomUUID(), key, verified: !key.startsWith("email:"), createdAt: at, updatedAt: at, source: { questionSet: set }, answers: answers as never, ...extra })
        const seeds = [
            mk("+14155550123", "qualifier", { role: "founder", companySize: "small", goals: ["inbox", "ops"], linkedin: "https://www.linkedin.com/in/ada" }, { phone: "+14155550123", name: "Ada Lovelace", email: "ada@analytical.co" }),
            mk("+12125550188", "deep", { fullName: "Grace Hopper", workEmail: "grace@navy.dev", company: "Compiler Co", role: "exec", stage: "growth", goals: ["research", "sales"], why: "Replace our manual reporting.", linkedin: "https://www.linkedin.com/in/grace" }, { phone: "+12125550188" }),
            mk("email:sam.lee@demo-seniorliving.org", "senior-living", { firstName: "Sam", lastName: "Lee", email: "sam.lee@demo-seniorliving.org", phone: "", organization: "Acme Senior Living", metBefore: "event", orgType: ["operator", "vendor"] }),
            mk("email:pat@demo-sunrise.org", "senior-living-extended", { firstName: "Pat", lastName: "Doe", email: "pat@demo-sunrise.org", phone: "(703) 470-6037", organization: "Sunrise Care", metBefore: "no", orgType: ["operator"], workOn: ["inbox", "comms"], teamSize: "40", teammates: "3", inspiration: "Free up my team's time." }),
        ]
        for (const r of seeds) { r.crm = await crm.createLead(r); await this.o.store.put({ ...r }); this.lifecycle.ensure(r) }
    }
    /** The Crm used by the lander's /api routes: the tower's connection when forwarding is on, else the configured base. */
    dynamicCrm(base: Crm): Crm {
        const self = this
        const real = (): Crm | undefined => {
            if (!self.pd || !self.s.forwardSubmissions) return undefined
            return pipedriveCrm(self.pd.creds, self.pdDemo?.fetch ?? self.pd.authedFetch, () => self.s.mapping)
        }
        return {
            createLead: async (r) => {
                const rl = real(); if (!rl || !self.pd) return base.createLead(r)
                const pick = await self.ownership.pick(self.factsOf(r)), m = self.s.mapping
                const crm = pick.ownerId != null && m ? pipedriveCrm(self.pd.creds, self.pdDemo?.fetch ?? self.pd.authedFetch, () => ({ ...m, ownerId: pick.ownerId })) : rl   // the owner goes in the create call itself
                const ref = await crm.createLead(r)
                if (pick.ownerId != null) {
                    if (!m) { self.automation.noteWrite(ref.id, { owner_id: pick.ownerId }); await runAction(self.pd, "assign", ref.id, { ownerId: pick.ownerId }) }   // no mapping: set the owner right after
                    ref.ownerId = pick.ownerId; self.ownership.record(ref.id, pick.ownerId)
                    self.logEvent(ref.id, "assigned", { data: { ownerId: pick.ownerId, rule: pick.ruleId, steps: pick.steps } })
                }
                return ref
            },
            updateLead: (ref, r) => (real() ?? base).updateLead(ref, r),
        }
    }

    /** What the ownership rules look at: track, verified, and each answer both raw (option ids) and as shown (labels). */
    factsOf(r: InviteRequest): LeadFacts {
        const set = getQuestionSet(r.source.questionSet), answers: Record<string, unknown> = {}
        for (const f of set?.fields ?? []) { const raw = (r.answers as Record<string, unknown>)[f.id]; if (raw == null || raw === "") continue; answers[f.id] = [raw, describeAnswer(f, raw as never)] }
        return { track: set?.track ?? "invite", verified: r.verified, answers }
    }
    /** Append to the lead timeline (also what the work queue and outcomes dashboard read). */
    logEvent(leadId: string, kind: string, o: { actor?: string; data?: unknown } = {}) {
        const at = new Date(this.now()).toISOString()
        try { this.db.run("INSERT INTO lead_events (lead_id, at, kind, actor, data) VALUES (?, ?, ?, ?, ?)", leadId, at, kind, o.actor ?? null, o.data === undefined ? null : JSON.stringify(o.data)) } catch { /* the timeline must never break the flow it observes */ }
        for (const f of this.bus) { try { f({ leadId, at, kind, actor: o.actor, data: o.data }) } catch { /* listener failure is its own problem */ } }
    }
    requestByKey(key: string) { return this.o.store.get(key) }
    /** Remove a person's local traces: deliveries, timeline, messages, lifecycle, reminder/claim/ownership state. */
    scrub(leadIds: Set<string>, q: { phone?: string }) {
        const ids = [...leadIds], marks = ids.map(() => "?").join(",") || "''"
        this.s.deliveries = this.s.deliveries.filter((d) => !(d.leadId && leadIds.has(d.leadId)))
        this.db.run(`DELETE FROM deliveries WHERE lead_id IN (${marks})`, ...ids); this.db.run(`DELETE FROM lead_events WHERE lead_id IN (${marks})`, ...ids)
        this.db.run(`DELETE FROM messages WHERE lead_id IN (${marks})`, ...ids)
        const p = String(q.phone ?? "").replace(/\D/g, "").slice(-10); if (p.length >= 7) this.db.run("DELETE FROM messages WHERE substr(replace(to_addr,'+',''), -10) = ?", p)
        this.dropLifecycle(leadIds)
        this.db.run(`DELETE FROM jobs WHERE status != 'done' AND kind IN ('pd.note') AND ${ids.length ? `(${ids.map(() => "payload LIKE ?").join(" OR ")})` : "0"}`, ...ids.map((i) => `%"${i}"%`))
        this.save()
    }
    dropLifecycle(leadIds: Set<string>) {
        for (const id of leadIds) {
            this.db.run("DELETE FROM lifecycle WHERE lead_id = ? OR req_id = ?", id, id); delete this.s.auto!.remind[id]; delete this.s.auto!.claims[id]; delete this.s.auto!.ownership.assigned[id]
        }
    }
    readonly bus = new Set<(e: { leadId: string; at: string; kind: string; actor?: string; data?: unknown }) => void>()

    async requests(includeArchived = false) {
        if (!this.pd) throw new Error("Connect Pipedrive first.")
        const { rows, users } = await listRequests(this.pd, this.s.mapping, { includeArchived })
        this.users = users
        // Option B fallback: if Pipedrive has no answers for a lead (fields not set up / older leads), use what our own Store captured.
        const stored = await this.o.store.list()
        for (const row of rows) {
            if (row.answerSource !== "none") continue
            const r = stored.find((x) => x.crm?.id === row.id)
            if (!r) continue
            const set = getQuestionSet(r.source.questionSet)
            for (const f of set?.fields ?? []) { const v = describeAnswer(f, (r.answers as Record<string, unknown>)[f.id] as never); if (v && v !== "—") row.answers[f.id] = v }
            row.answerSource = "store"; row.unverified = !r.verified
        }
        const used = new Set(rows.flatMap((r) => Object.keys(r.answers)))
        const columns = fieldSpecs().filter((f) => used.has(f.id)).map((f) => ({ id: f.id, label: f.label }))
        return { rows, users, columns, actions: actionCatalog(), meter: this.pd.meter }
    }
    /** Remember our own write so the poller/webhook does not announce it back to Slack. */
    private echo(key: string, lead: string, arg: { ownerId?: number } = {}) { const f: Record<string, unknown> = key === "assign" ? { owner_id: arg.ownerId } : key === "labels" ? { label_ids: undefined } : key === "archive" ? { is_archived: true } : key === "unarchive" ? { is_archived: false } : {}; if (Object.keys(f).length) this.automation.noteWrite(lead, f) }
    async act(key: ActionKey, leadIds: string[], arg: { ownerId?: number; labelIds?: string[]; text?: string; reason?: string }, actor?: string) {
        if (!this.pd) throw new Error("Connect Pipedrive first.")
        if (!ACTIONS.some((a) => a.key === key)) throw new Error("Unknown action")
        const results: { id: string; ok: boolean; error?: string }[] = []
        for (const lid of leadIds) {
            try {
                this.echo(key, lid, arg); await runAction(this.pd, key, lid, arg); results.push({ id: lid, ok: true })
                this.logEvent(lid, `action.${key}`, { actor, data: { ownerId: arg.ownerId, reason: arg.reason, text: arg.text?.slice(0, 200) } })
                if (key === "assign") this.lifecycle.advance(lid, "claimed", { actor, note: "assigned in the control tower" })
            }
            catch (e) { results.push({ id: lid, ok: false, error: e instanceof Error ? e.message : String(e) }) }
        }
        return results
    }

    /* ---------- Slack ---------- */
    async connectSlack(a: { demo?: boolean; botToken?: string; appToken?: string; signingSecret?: string; remember?: boolean }) {
        let c: SlackClient
        if (a.demo) { this.slackDemo = fakeSlack(); c = new SlackClient("xoxb-demo", this.recorder.wrap(this.slackDemo.fetch, "slack")) }
        else {
            if (!a.botToken?.startsWith("xoxb-")) throw new Error("Bot token should start with xoxb-.")
            if (a.appToken && !a.appToken.startsWith("xapp-")) throw new Error("App-level token should start with xapp-.")
            this.slackDemo = undefined; c = new SlackClient(a.botToken.trim(), this.recorder.wrap(this.fx(), "slack"))
        }
        const t = await c.authTest()
        this.slack = c; this.slackInfo = { team: t.team, bot: t.user }
        const prev = this.s.slack && !this.s.slack.demo && !a.demo ? this.s.slack : undefined   // a re-install (OAuth gives only a bot token) keeps the Socket Mode token and signing secret
        this.s.slack = { botToken: c.token, appToken: a.appToken?.trim() || prev?.appToken, signingSecret: a.signingSecret?.trim() || this.s.slack?.signingSecret, demo: !!a.demo }; this.s.remember = this.s.remember || !!a.remember
        this.socket?.stop(); this.socket = undefined; this.socketStatus = "off"
        if (this.s.slack.appToken && !a.demo) await this.startSocket()
        this.save()
        return this.slackView()
    }
    private async startSocket() {
        const app = this.s.slack?.appToken; if (!app) return
        this.socket = new SocketRunner({ appToken: app, fetchImpl: this.recorder.wrap(this.fx(), "slack"), WebSocketImpl: this.o.WebSocketImpl, onInteractive: (p) => this.interactive(p), onStatus: (st) => { this.socketStatus = st; this.socketLog.unshift({ at: new Date().toISOString(), event: String(st) }); this.socketLog.length = Math.min(this.socketLog.length, 50) } })
        await this.socket.start()
    }
    disconnectSlack() { this.socket?.stop(); this.socket = undefined; this.slack = undefined; this.slackDemo = undefined; this.slackInfo = undefined; delete this.s.slack; this.save() }
    async channels(): Promise<SlackChannel[]> { if (!this.slack) throw new Error("Connect Slack first."); return this.slack.listChannels() }
    async joinChannel(ch: string) { if (!this.slack) throw new Error("Connect Slack first."); await this.slack.join(ch) }

    setTemplates(t: Template[]) { this.s.templates = t; this.save() }
    setRules(r: Rule[]) { this.s.rules = r; this.save() }
    async setDefaultChannel(channel: string) {
        const ch = (await this.channels()).find((c) => c.id === channel); if (!ch) throw new Error("Channel not found")
        const rule: Rule = { id: DEFAULT_RULE_ID, name: "Every new invite request → leads channel", enabled: true, events: ["new", "updated"], tracks: [], verifiedOnly: false, channel: ch.id, channelName: ch.name, templateId: "auto", routing: defaultRouting(), repeat: "thread" }
        const rules = this.s.rules.filter((r) => r.id !== DEFAULT_RULE_ID); this.setRules([rule, ...rules]); return rule
    }
    slackActive() { return !!this.slack && this.s.rules.some((r) => r.enabled) }
    /** "auto" (or an unknown id) picks the template for the request's track. */
    private tpl(idv: string, track: string) { return this.s.templates.find((t) => t.id === idv) ?? this.s.templates.find((t) => t.id === (track === "senior-living" ? "senior-default" : "invite-default")) ?? this.s.templates[0]! }

    /** A DM is a compact card for the lead's owner (no archive button; claim lets them take it explicitly). */
    dmTemplate(headline = "New lead assigned to you"): Template { return { id: "dm", name: "Owner DM", header: headline, showContact: true, showOwner: false, fieldIds: ["role", "companySize", "organization", "metBefore", "orgType"], buttons: ["open", "claim"], footer: false } }
    private tplFor(d: Delivery) { return d.purpose === "dm" ? this.dmTemplate() : this.tpl(d.templateId ?? "", d.data?.track ?? "invite") }
    private async deliver(rule: { id?: string; name?: string; channel: string; channelName: string; templateId: string }, data: NotifyData, prior?: Delivery, o: { mention?: string; jobKey?: string; inWorker?: boolean } = {}): Promise<Delivery> {
        const t = this.tpl(rule.templateId, data.track), mention = o.mention ?? prior?.mention, msg = buildMessage(t, data, { mention })
        const d: Delivery = prior ?? { id: id(), at: new Date(this.now()).toISOString(), kind: "message", purpose: "channel", ruleId: rule.id, ruleName: rule.name, channel: rule.channel, channelName: rule.channelName, leadId: data.leadId, title: data.title, status: "failed", attempts: 0, templateId: t.id, data, mention, jobKey: o.jobKey }
        d.attempts++
        try {
            if (!this.slack) throw new Error("Slack is not connected")
            const r = await postWithRecovery(this.slack, rule.channel, msg.text, msg.blocks)
            d.status = "sent"; d.ts = r.ts; delete d.error
            d.permalink = await this.slack.permalink(rule.channel, r.ts).then((x) => x.permalink).catch(() => undefined)
            if (data.leadId) this.logEvent(data.leadId, "slack.posted", { data: { channel: rule.channelName, purpose: d.purpose } })
        } catch (e) {
            const c = classifyFailure(e); d.error = e instanceof SlackError ? e.code : e instanceof Error ? e.message : String(e)
            d.status = c.permanent ? "failed" : "queued"   // transient (rate limit, 5xx, network): the outbox retries with backoff
            if (d.status === "queued" && !o.inWorker) this.queue.enqueue("delivery.retry", `dlv:${d.id}:${d.attempts}`, { id: d.id }, this.now() + 5_000)
        }
        metrics.inc("tower_deliveries_total", { purpose: d.purpose ?? "channel", status: d.status })
        if (!prior) this.s.deliveries.unshift(d)
        this.s.deliveries = this.s.deliveries.slice(0, 1000); this.save()
        return d
    }
    /** Called by the lander's submit path. Evaluates every enabled rule; failures are logged, never thrown. */
    async onRequest(r: InviteRequest, crm: { id: string; url?: string } | undefined, kind: "new" | "updated", jobKey?: string) {
        const track = getQuestionSet(r.source.questionSet)?.track ?? "invite"
        const def = this.automation.defaultOwner(), ownerId = (r.crm as { ownerId?: number } | undefined)?.ownerId ?? def.id, ownerName = this.users.find((u) => u.id === ownerId)?.name ?? def.name
        const data: NotifyData = { ...fromInvite(r, crm, ownerName), ownerId }
        const out: Delivery[] = []
        for (const rule of this.s.rules) {
            if (!rule.enabled || !rule.events.includes(kind)) continue
            if (rule.tracks.length && !rule.tracks.includes(track as never)) continue
            if (rule.verifiedOnly && !r.verified) continue
            if (jobKey && this.s.deliveries.some((x) => x.jobKey === jobKey && x.ruleId === rule.id && x.status !== "failed")) continue   // already delivered by an earlier run of this job
            if (kind === "updated") out.push(...(await this.automation.repeat(rule, data, () => this.routed(rule, data, jobKey))))
            else out.push(...(await this.routed(rule, data, jobKey)))
        }
        return out
    }
    /** Channel post (with @here / owner mention, optional owner-channel override) plus the owner DM. */
    private async routed(rule: Rule, data: NotifyData, jobKey?: string): Promise<Delivery[]> {
        const route = await this.automation.route(rule, data)
        if (route.skip) return []
        const ch = route.channel === rule.channel ? rule : { ...rule, channel: route.channel, channelName: route.channel }
        const d = await this.deliver(ch, data, undefined, { mention: route.mentionText || undefined, jobKey })
        if (route.notes.length) d.note = route.notes.join("; ")
        const out = [d]
        if (route.dm) { const x = await this.automation.dm(route.dm, data, undefined, route.quiet); if (x) out.push(x) }
        return out
    }
    async sendTest(channel: string, templateId: string, leadId?: string) {
        const ch = (await this.channels()).find((c) => c.id === channel); if (!ch) throw new Error("Channel not found")
        let data = sampleData("invite")
        if (leadId && this.pd) { const { rows } = await this.requests(); const row = rows.find((x) => x.id === leadId); if (row) data = { ...fromRow(row), ownerId: row.ownerId ?? undefined } }
        else if (this.s.templates.find((t) => t.id === templateId)?.id.startsWith("senior")) data = sampleData("senior-living")
        return this.deliver({ id: "test", name: "Test message", channel: ch.id, channelName: ch.name, templateId }, { ...data, title: "[TEST] " + data.title })
    }
    async resend(leadId: string, channel: string, templateId: string) {
        const ch = (await this.channels()).find((c) => c.id === channel); if (!ch) throw new Error("Channel not found")
        const { rows } = await this.requests(true); const row = rows.find((x) => x.id === leadId); if (!row) throw new Error("Lead not found")
        return this.deliver({ id: "manual", name: "Manual send", channel: ch.id, channelName: ch.name, templateId }, { ...fromRow(row), ownerId: row.ownerId ?? undefined })
    }
    async retry(deliveryId: string, o: { inWorker?: boolean } = {}) {
        const d = this.s.deliveries.find((x) => x.id === deliveryId); if (!d || d.kind !== "message" || !d.data) throw new Error("Nothing to retry")
        return this.deliver({ id: d.ruleId, name: d.ruleName, channel: d.channel, channelName: d.channelName, templateId: d.templateId ?? "" }, d.data, d, { inWorker: o.inWorker })
    }
    /** Retry any failed or queued delivery: channel posts re-render from their data; DMs, reminders, digests and event posts resend what was stored. */
    async retryAny(deliveryId: string, o: { inWorker?: boolean } = {}) {
        const d = this.s.deliveries.find((x) => x.id === deliveryId); if (!d || d.kind !== "message" || d.status === "sent") return d
        if ((!d.purpose || d.purpose === "channel") && d.data) return this.retry(deliveryId, o)
        return this.automation.retryPost(d, o)
    }

    /** Slack block_actions payload (from Socket Mode). Claim = set the Pipedrive owner to the user with the clicker's email. */
    async interactive(p: any) {
        if (p?.type === "block_actions") this.clicks++
        if (p?.type !== "block_actions" || !this.slack) return
        const a = p.actions?.[0]; if (!a || !["tower_claim", "tower_archive", "tower_snooze", "tower_ack"].includes(a.action_id)) return
        const channel: string = p.channel?.id, ts: string = p.message?.ts, user: string = p.user?.id
        let lead = ""; try { lead = JSON.parse(a.value).lead } catch { return }
        const parent = this.s.deliveries.find((d) => d.kind === "message" && d.leadId === lead && d.ts === ts)
        const log = (status: "sent" | "failed", title: string, error?: string) => { this.s.deliveries.unshift({ id: id(), at: new Date(this.now()).toISOString(), kind: "action", channel, channelName: parent?.channelName ?? channel, leadId: lead, title, status, attempts: 1, error }); this.save() }
        const say = (text: string) => this.slack!.ephemeral(channel, user, text).catch(() => undefined)
        /** Update every card for this lead (channel post and owner DM) so nobody acts on a stale one. */
        const redrawAll = async (status: string, ownerName?: string, scope: "all" | "reminders" = "all") => {
            for (const d of this.s.deliveries.filter((x) => x.kind === "message" && x.leadId === lead && x.status === "sent" && x.ts && (x.data || x.blocks) && (scope === "all" || x.purpose === "reminder"))) {
                if (d.data) {
                    if (ownerName) d.data.ownerName = ownerName
                    const m = buildMessage(this.tplFor(d), d.data, { mention: d.mention })
                    await this.slack!.update(d.channel, d.ts!, m.text, withOutcome(m.blocks as any[], status)).catch(() => undefined)
                } else if (d.purpose === "reminder" && d.blocks) await this.slack!.update(d.channel, d.ts!, d.text ?? d.title, withOutcome(d.blocks as any[], status)).catch(() => undefined)   // reminder buttons must not outlive the decision
            }
        }
        if (a.action_id === "tower_snooze") { const m = this.automation.snooze(lead); await say(`Snoozed reminders for ${m >= 60 ? m / 60 + " h" : m + " min"}.`); return log("sent", "snoozed") }
        if (a.action_id === "tower_ack") { this.automation.stopReminders(lead, "acknowledged"); await redrawAll(`👍 Acknowledged by <@${user}>`, undefined, "reminders"); await say("Acknowledged. No more reminders for this lead."); return log("sent", "acknowledged") }
        if (!this.pd) { await say("Pipedrive isn't connected in the control tower, so I can't do that."); return log("failed", `${a.action_id} (no Pipedrive)`, "pipedrive not connected") }
        try {
            if (a.action_id === "tower_claim") {
                const email = (await this.slack.userInfo(user)).user.profile?.email
                if (!email) { await say("I can't read your Slack email. Add the `users:read.email` scope to the app, then try again."); return log("failed", "claim", "no email scope") }
                const owner = (this.users.length ? this.users : await listUsers(this.pd)).find((u) => u.email.toLowerCase() === email.toLowerCase() && u.active)
                if (!owner) { await say(`No active Pipedrive user has the email ${email}.`); return log("failed", "claim", "no matching pipedrive user") }
                // Two people can click Claim on the same lead: never silently take it from a different, non-default owner.
                const cur = ((await this.pd.call<any>("GET", `/api/v1/leads/${lead}`)).data ?? {}).owner_id as number | undefined, def = this.automation.defaultOwner().id
                if (cur != null && cur !== def && cur !== owner.id) { const who = this.users.find((u) => u.id === cur)?.name ?? `user ${cur}`; await say(`Already claimed by ${who}.`); return log("failed", "claim", `already claimed by ${who}`) }
                this.echo("assign", lead, { ownerId: owner.id }); await runAction(this.pd, "assign", lead, { ownerId: owner.id })
                this.s.auto!.claims[lead] = { by: owner.name, at: new Date(this.now()).toISOString() }; this.automation.stopReminders(lead, "claimed"); this.logEvent(lead, "claimed", { actor: owner.name, data: { via: "slack" } }); this.lifecycle.advance(lead, "claimed", { actor: owner.name })
                await redrawAll(`✅ Claimed by <@${user}> (${owner.name})`, owner.name); log("sent", `claimed by ${owner.name}`)
            } else {
                this.echo("archive", lead); await runAction(this.pd, "archive", lead, { reason: "archived from Slack" }); this.automation.stopReminders(lead, "archived")
                await redrawAll(`🗄 Archived by <@${user}>`); log("sent", "archived from Slack")
            }
        } catch (e) { const msg = e instanceof PipedriveError || e instanceof SlackError || e instanceof Error ? e.message : String(e); await say(`That didn't work: ${msg}`); log("failed", a.action_id, msg) }
    }
    /** Demo only: pretend a Slack user clicked a button (no workspace needed). */
    async simulateClick(deliveryId: string, action: "tower_claim" | "tower_archive" | "tower_snooze" | "tower_ack", slackUser = "U_WILL") {
        const d = this.s.deliveries.find((x) => x.id === deliveryId); if (!d?.ts || !d.leadId) throw new Error("Delivery has no message to click")
        await this.interactive({ type: "block_actions", user: { id: slackUser }, channel: { id: d.channel }, message: { ts: d.ts }, actions: [{ action_id: action, value: JSON.stringify({ lead: d.leadId }) }] })
    }

    /** Configuration an operator can change, for the audit log's before/after (credentials are never included; redaction is applied again on write). */
    configSnapshot(): Record<string, unknown> {
        const a = this.s.auto
        return { rules: this.s.rules, templates: this.s.templates, forwardSubmissions: this.s.forwardSubmissions, auto: a ? { ...a, poll: undefined, remind: undefined, claims: undefined, queue: undefined, people: a.people } : undefined,
            pipedrive: this.s.pd ? { domain: this.s.pd.companyDomain, demo: this.s.pd.demo, oauth: !!this.s.pd.oauth } : null, slack: this.s.slack ? { demo: this.s.slack.demo, socket: !!this.s.slack.appToken, signing: !!this.s.slack.signingSecret } : null }
    }
    slackSigningSecret() { return this.s.slack?.signingSecret || this.o.slackSigningSecret }

    /* ---------- views (never include secrets) ---------- */
    pdView() { return { connected: !!this.pd, oauth: !!this.s.pd?.oauth, demo: !!this.pdDemo, env: this.envTag, live: this.pdLive(), domain: this.pd?.creds.companyDomain, user: this.pdMe, mapping: this.s.mapping ? { labels: Object.keys(this.s.mapping.labelIds).length, fields: Object.keys(this.s.mapping.fieldKeys).length, setupAt: this.s.mapping.setupAt } : null, forwardSubmissions: this.s.forwardSubmissions, meter: this.pd?.meter, remembered: this.s.remember && !!this.s.pd } }
    slackView() { return { connected: !!this.slack, signing: !!this.slackSigningSecret(), demo: !!this.slackDemo, live: this.slackLive(), team: this.slackInfo?.team, bot: this.slackInfo?.bot, buttons: this.socketStatus, buttonsConfigured: !!this.s.slack?.appToken || !!this.slackDemo, socketError: this.socket?.lastError || undefined, rules: this.s.rules, templates: this.s.templates, auto: this.s.auto, activeRules: this.s.rules.filter((r) => r.enabled).length } }
    view() { return { pipedrive: this.pdView(), slack: this.slackView(), fieldSpecs: fieldSpecs().length } }

    /** Re-connect from a remembered local file at startup (real credentials only). */
    async restore() {
        const { pd, slack } = this.s
        if (pd && !pd.demo) await this.connectPipedrive({ companyDomain: pd.companyDomain, apiToken: pd.apiToken, oauth: pd.oauth, remember: true, forward: this.s.forwardSubmissions }).catch(() => undefined)
        if (slack && !slack.demo) await this.connectSlack({ botToken: slack.botToken, appToken: slack.appToken, signingSecret: slack.signingSecret, remember: true }).catch(() => undefined)
    }
}
export { QUESTION_SETS }
