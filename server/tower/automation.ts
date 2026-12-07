/* Slack automation for the control tower: per-person routing (@here, owner mention, owner DM), repeat-submission
   threads, stale-unclaimed-lead reminders with escalation, a digest, and Pipedrive-side events (polling first,
   webhook receiver as the second transport) with echo suppression. Pure helpers are exported for tests. */
import { defaultLifecycle, type LifecycleSettings } from "./lifecycle.ts"
import { defaultOwnership, type OwnershipState, type OwnRule } from "./ownership.ts"
import { timingSafeEqual } from "node:crypto"
import { z } from "zod"
import type { Tower, Delivery, Rule } from "./service.ts"
import { buildMessage, esc, fromRow, sampleData, withOutcome, type NotifyData, type Template } from "./messages.ts"
import { PipedriveError, listRequests, listUsers, type RequestRow } from "./pipedrive.ts"
import { SlackError, postWithRecovery, type SlackUser } from "./slack.ts"
import { classifyFailure } from "../outbox.ts"
import { metrics } from "../metrics.ts"
import { WebhookError, parseWebhookEvent, type WebhookEvent } from "./webhook.ts"

/* ---------- settings ---------- */
export type Quiet = { start: number; end: number }   // team time zone, hours; wraps midnight when start > end
export type Routing = { here: "none" | "here" | "channel"; mentionOwner: boolean; dmOwner: boolean; fallback: "channel" | "skip"; ownerChannels: Record<string, string>; quiet?: Quiet }
export const defaultRouting = (): Routing => ({ here: "here", mentionOwner: true, dmOwner: true, fallback: "channel", ownerChannels: {} })
export type RepeatPolicy = "ignore" | "message" | "thread"
export type ReminderStep = { afterMin: number; action: "thread" | "dm" | "escalate" }
export type Hours = { tz: string; start: number; end: number; days: number[] }
export type PdEventRule = { id: string; name: string; enabled: boolean; kinds: string[]; channel: string; channelName: string; mentionOwner: boolean; dmOwner: boolean; thread: boolean; scope?: "ours" | "all" }
export type AutoState = {
    people: Record<string, { slackId?: string; via: "email" | "override" | "none"; email?: string; error?: string; at?: string }>
    reminders: { enabled: boolean; businessOnly: boolean; steps: ReminderStep[]; hours: Hours; escalation: { target: string }; snoozeMin: number; tickMin: number }
    digest: { enabled: boolean; hour: number; days: number[]; channel: string; channelName: string }
    events: { poll: { enabled: boolean; intervalMin: number }; rules: PdEventRule[]; webhook: { enabled: boolean; user?: string; password?: string; url?: string; ids: number[] } }
    limits: { dmPerDay: number }   // 0 = unlimited; per recipient per local day
    alerts: { target: string }   // who gets health alerts ("" = the default owner); name, email or Slack id
    queue: { slackId: string; headline: string; data: NotifyData; at: string; quiet: Quiet }[]   // DMs held for quiet hours
    poll?: { since?: string; dealsSince?: string; snap: Record<string, { ownerId: number | null; labels: string; archived: boolean; title: string }>; dealSnap: Record<string, { stage: unknown; status: unknown; owner: unknown }> }
    remind: Record<string, { sent: number[]; tries?: Record<string, number>; snoozeUntil?: string; stopped?: string }>
    claims: Record<string, { by: string; at: string }>
    ownership: OwnershipState
    lifecycle: LifecycleSettings
    privacy: { retentionDays: number }   // 0 = keep (our copies only)
    lastDigestDay?: string
}
export const EVENT_KINDS = ["lead.created", "lead.owner_changed", "lead.labels_changed", "lead.archived", "lead.unarchived", "lead.deleted", "deal.created", "deal.stage_changed", "deal.status_changed", "deal.deleted", "note.created"] as const
export const defaultAuto = (): AutoState => ({
    people: {},
    reminders: { enabled: false, businessOnly: true, steps: [{ afterMin: 30, action: "thread" }, { afterMin: 120, action: "dm" }, { afterMin: 1440, action: "escalate" }], hours: { tz: "America/Los_Angeles", start: 9, end: 18, days: [1, 2, 3, 4, 5] }, escalation: { target: "el-jefe" }, snoozeMin: 120, tickMin: 5 },
    digest: { enabled: false, hour: 9, days: [1, 2, 3, 4, 5], channel: "", channelName: "" },
    events: { poll: { enabled: false, intervalMin: 5 }, rules: [], webhook: { enabled: false, ids: [] } },
    remind: {}, claims: {}, ownership: defaultOwnership(), lifecycle: defaultLifecycle(), privacy: { retentionDays: 0 }, limits: { dmPerDay: 0 }, alerts: { target: "" }, queue: [],
})

/* ---------- time ---------- */
const DOW: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const FMT = new Map<string, Intl.DateTimeFormat>()
const fmt = (tz: string) => { let f = FMT.get(tz); if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" }); FMT.set(tz, f) } return f }
export const validTz = (tz: string) => { try { fmt(tz); return true } catch { return false } }
export function localParts(ms: number, tz: string) {
    const p = Object.fromEntries(fmt(tz).formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
    return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, minute: Number(p.minute), dow: DOW[p.weekday!] ?? 0, y: Number(p.year), mo: Number(p.month), d: Number(p.day) }
}
/** Wall-clock time in `tz` expressed as if it were UTC (so day arithmetic is plain integer math). */
const wall = (ms: number, tz: string) => { const l = localParts(ms, tz); return Date.UTC(l.y, l.mo - 1, l.d, l.hour, l.minute) }
export const inBusinessHours = (ms: number, h: Hours) => { const l = localParts(ms, h.tz); return h.days.includes(l.dow) && l.hour >= h.start && l.hour < h.end }
export const inQuiet = (ms: number, tz: string, q: Quiet) => { const hr = localParts(ms, tz).hour; return q.start <= q.end ? hr >= q.start && hr < q.end : hr >= q.start || hr < q.end }
/** Minutes inside business hours between two instants (capped at 31 days). Day arithmetic on wall-clock time: a DST change inside the span shifts the result by at most an hour. */
export function businessMinutes(fromMs: number, toMs: number, h: Hours): number {
    if (toMs <= fromMs) return 0
    const wf = wall(fromMs, h.tz), wt = wall(Math.min(toMs, fromMs + 31 * 86_400_000), h.tz), DAY = 86_400_000
    let n = 0
    for (let day = Math.floor(wf / DAY) * DAY; day <= wt; day += DAY) {
        if (!h.days.includes(new Date(day).getUTCDay())) continue
        const lo = Math.max(wf, day + h.start * 3_600_000), hi = Math.min(wt, day + h.end * 3_600_000)
        if (hi > lo) n += (hi - lo) / 60_000
    }
    return Math.round(n)
}
/** First instant at which `afterMin` (business or wall) minutes have passed since `fromMs`. */
export function dueAt(fromMs: number, afterMin: number, h: Hours, businessOnly: boolean): number {
    if (!businessOnly) return fromMs + afterMin * 60_000
    let lo = fromMs, hi = fromMs + 31 * 86_400_000
    for (let i = 0; i < 24 && hi - lo > 30_000; i++) { const mid = (lo + hi) / 2; if (businessMinutes(fromMs, mid, h) >= afterMin) hi = mid; else lo = mid }
    return Math.round(hi)
}

/* ---------- routing (pure) ---------- */
export type Route = { channel: string; mentions: string[]; mentionText: string; dm?: string; notes: string[]; skip?: boolean; quiet?: Quiet }
export async function resolveRoute(rule: { channel: string; routing?: Routing }, ownerId: number | undefined, slackIdFor: (pdUserId: number) => Promise<string | undefined>): Promise<Route> {
    const r = rule.routing ?? defaultRouting(), notes: string[] = [], mentions: string[] = []
    if (r.here === "here") mentions.push("<!here>"); else if (r.here === "channel") mentions.push("<!channel>")
    let channel = rule.channel, dm: string | undefined
    if (ownerId != null) {
        const sid = await slackIdFor(ownerId)
        if (sid) { if (r.mentionOwner) mentions.push(`<@${sid}>`); if (r.dmOwner) dm = sid; const oc = r.ownerChannels[String(ownerId)]; if (oc) channel = oc }
        else notes.push(`owner ${ownerId} has no matching Slack user`)
    } else if (r.mentionOwner || r.dmOwner) notes.push("lead has no owner")
    const wantedOwner = r.mentionOwner || r.dmOwner
    if (wantedOwner && !dm && !mentions.some((m) => m.startsWith("<@")) && r.fallback === "skip") return { channel, mentions, mentionText: "", notes, skip: true }
    return { channel, mentions, mentionText: mentions.join(" "), dm, notes, quiet: r.quiet }
}

/* ---------- events (normalized) ---------- */
export type PdEvent = { id: string; source: "poll" | "webhook"; kind: string; entity: "lead" | "deal" | "note"; entityId: string | number; title: string; url?: string; ownerId?: number | null; changes: { field: string; from: unknown; to: unknown }[]; at: string; byUserId?: string | number; ours?: boolean }
export function fromWebhook(ev: WebhookEvent, ctx: { domain?: string; isOurs: (entity: string, d: Record<string, any>) => boolean }): PdEvent | null {
    const entity = ev.entity as string, d = ev.data ?? {}, prev = ev.previous ?? {}
    if (entity !== "lead" && entity !== "deal" && entity !== "note") return null
    const ours = ctx.isOurs(entity, { ...prev, ...d })
    if (entity === "lead" && !ours) return null
    const changes = Object.keys(prev).filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(d[k])).map((k) => ({ field: k, from: prev[k], to: d[k] }))
    const has = (f: string) => changes.some((c) => c.field === f)
    let kind: string | undefined
    if (ev.action === "create") kind = `${entity}.created`
    else if (ev.action === "delete") kind = `${entity}.deleted`
    else if (entity === "lead") kind = has("is_archived") ? (d.is_archived ? "lead.archived" : "lead.unarchived") : has("owner_id") ? "lead.owner_changed" : has("label_ids") ? "lead.labels_changed" : undefined
    else if (entity === "deal") kind = has("stage_id") ? "deal.stage_changed" : has("status") ? "deal.status_changed" : undefined
    if (!kind) return null
    const url = ctx.domain && entity === "lead" && d.id ? `https://${ctx.domain}.pipedrive.com/leads/inbox/${d.id}` : ctx.domain && entity === "deal" && d.id ? `https://${ctx.domain}.pipedrive.com/deal/${d.id}` : undefined
    return { id: ev.dedupeKey, source: "webhook", kind, entity, entityId: ev.entityId ?? d.id, title: String(d.title ?? d.content ?? `${entity} ${ev.entityId ?? ""}`).slice(0, 150), url, ownerId: d.owner_id ?? d.user_id ?? null, changes, at: ev.timestamp, byUserId: (ev as any).byUserId, ours }
}

const OURS_TITLE = /^(Invite request|Senior Living inquiry) ·/
const KIND_TITLE: Record<string, string> = {
    "lead.created": "New lead in Pipedrive", "lead.owner_changed": "Lead reassigned in Pipedrive", "lead.labels_changed": "Lead labels changed in Pipedrive", "lead.archived": "Lead archived in Pipedrive", "lead.unarchived": "Lead restored in Pipedrive",
    "lead.deleted": "Lead deleted in Pipedrive", "deal.created": "New deal in Pipedrive", "deal.stage_changed": "Deal moved stage", "deal.status_changed": "Deal status changed", "deal.deleted": "Deal deleted", "note.created": "Note added in Pipedrive",
}
const age = (min: number) => (min >= 1440 ? `${Math.round(min / 144) / 10} days` : min >= 60 ? `${Math.round(min / 6) / 10} h` : `${min} min`)

/* ---------- settings validation ---------- */
const bool = z.boolean(), int = (lo: number, hi: number) => z.number().int().min(lo).max(hi)
const evRule = z.object({ id: z.string().min(1).max(40), name: z.string().max(80), enabled: bool, kinds: z.array(z.enum(EVENT_KINDS)).max(EVENT_KINDS.length), channel: z.string().min(1).max(40), channelName: z.string().max(80), mentionOwner: bool, dmOwner: bool, thread: bool, scope: z.enum(["ours", "all"]).optional() }).strict()
const cond = z.object({ field: z.string().min(1).max(40), op: z.enum(["is", "not", "in", "contains"]), value: z.union([z.string().max(100), z.array(z.string().max(100)).max(20)]) }).strict()
const assign = z.discriminatedUnion("kind", [z.object({ kind: z.literal("user"), userId: int(1, 1e12) }).strict(), z.object({ kind: z.literal("round-robin"), pool: z.array(int(1, 1e12)).min(1).max(50) }).strict(), z.object({ kind: z.literal("least-loaded"), pool: z.array(int(1, 1e12)).min(1).max(50) }).strict()])
const ownRule = z.object({ id: z.string().min(1).max(40), name: z.string().max(80), enabled: bool, when: z.object({ tracks: z.array(z.string().max(40)).max(10).optional(), verified: bool.optional(), answers: z.array(cond).max(10).optional() }).strict(), assign }).strict()
export const settingsSchema = z.object({
    reminders: z.object({
        enabled: bool, businessOnly: bool, snoozeMin: int(5, 10_080), tickMin: int(1, 60),
        steps: z.array(z.object({ afterMin: int(1, 43_200), action: z.enum(["thread", "dm", "escalate"]) })).min(1).max(10),
        hours: z.object({ tz: z.string().refine(validTz, "unknown time zone"), start: int(0, 23), end: int(1, 24), days: z.array(int(0, 6)).max(7) }).partial().strict(),
        escalation: z.object({ target: z.string().min(1).max(100) }).partial().strict(),
    }).partial().strict(),
    digest: z.object({ enabled: bool, hour: int(0, 23), days: z.array(int(0, 6)).max(7), channel: z.string().max(40), channelName: z.string().max(80) }).partial().strict(),
    limits: z.object({ dmPerDay: int(0, 50) }).partial().strict(),
    alerts: z.object({ target: z.string().max(100) }).partial().strict(),
    events: z.object({ poll: z.object({ enabled: bool, intervalMin: int(1, 1440) }).partial().strict(), rules: z.array(evRule).max(20) }).partial().strict(),
    ownership: z.object({ rules: z.array(ownRule).max(30), fallback: z.enum(["default", "round-robin", "least-loaded"]), pool: z.array(int(1, 1e12)).max(50), away: z.array(int(1, 1e12)).max(50) }).partial().strict(),
    lifecycle: z.object({ confirmation: z.object({ enabled: bool, text: z.string().min(1).max(320) }).partial().strict(), invite: z.object({ text: z.string().min(1).max(320), link: z.string().max(300).refine((u) => !u || /^https:\/\//.test(u), "link must start with https://") }).partial().strict(), noResponseDays: int(0, 365) }).partial().strict(),
    privacy: z.object({ retentionDays: int(0, 3650) }).partial().strict(),
}).partial().strict()

export class Automation {
    private slackUsers?: { at: number; list: SlackUser[] }
    private recent = new Map<string, Map<string, { until: number; value?: string }>>()
    private seen: string[] = []
    private lastPoll = 0; private lastRemind = 0
    eventLog: { at: string; kind: string; title: string; source: string; delivered: number; note?: string }[] = []
    constructor(private t: Tower) {}
    get a(): AutoState { return this.t.s.auto! }
    private now() { return this.t.now() }

    /* ----- people: Pipedrive user <-> Slack user ----- */
    defaultOwner() { const id = this.t.s.mapping?.ownerId ?? this.t.pdMe?.id; return { id, name: this.t.users.find((u) => u.id === id)?.name ?? this.t.pdMe?.name } }
    async slackIdFor(pdUserId: number): Promise<string | undefined> {
        const key = String(pdUserId), hit = this.a.people[key]
        if (hit?.via === "override") return hit.slackId
        if (hit && hit.at && this.now() - Date.parse(hit.at) < 3_600_000) return hit.slackId
        if (!this.t.slack) return undefined
        const u = (this.t.users.length ? this.t.users : this.t.pd ? await listUsers(this.t.pd) : []).find((x) => x.id === pdUserId)
        if (!u?.email) { this.a.people[key] = { via: "none", error: "no Pipedrive email", at: new Date(this.now()).toISOString() }; return undefined }
        try { const s = await this.t.slack.lookupByEmail(u.email); this.a.people[key] = { slackId: s.id, via: "email", email: u.email, at: new Date(this.now()).toISOString() }; return s.id }
        catch (e) { this.a.people[key] = { via: "none", email: u.email, error: e instanceof SlackError ? e.code : String(e), at: new Date(this.now()).toISOString() }; return undefined }
    }
    async people() {
        const users = this.t.users.length ? this.t.users : this.t.pd ? await listUsers(this.t.pd).catch(() => []) : []
        for (const u of users) if (u.active) await this.slackIdFor(u.id)
        return users.map((u) => ({ id: u.id, name: u.name, email: u.email, active: u.active, ...(this.a.people[String(u.id)] ?? { via: "none" as const }) }))
    }
    setOverride(pdUserId: number, slackId: string) { if (slackId) this.a.people[String(pdUserId)] = { slackId, via: "override", at: new Date(this.now()).toISOString() }; else delete this.a.people[String(pdUserId)]; this.t.save() }
    async listSlackUsers(): Promise<SlackUser[]> {
        if (!this.t.slack) return []
        if (this.slackUsers && this.now() - this.slackUsers.at < 600_000) return this.slackUsers.list
        const list = await this.t.slack.listUsers().catch(() => [] as SlackUser[]); this.slackUsers = { at: this.now(), list }; return list
    }
    /** Resolve an escalation target ("el-jefe", an email, or a U… id) to a Slack user. Unresolved targets stay as visible placeholder text. */
    async resolveTarget(spec: string): Promise<{ slackId?: string; display: string; placeholder: boolean }> {
        const s = spec.trim().replace(/^@/, "")
        if (/^[UW][A-Z0-9]{6,}$/.test(s)) return { slackId: s, display: `<@${s}>`, placeholder: false }
        if (s.includes("@") && this.t.slack) { try { const u = await this.t.slack.lookupByEmail(s); return { slackId: u.id, display: `<@${u.id}>`, placeholder: false } } catch { /* fall through */ } }
        const lc = s.toLowerCase(), u = (await this.listSlackUsers()).find((x) => !x.deleted && [x.name, x.real_name, x.profile?.display_name, x.profile?.email].some((v) => v?.toLowerCase() === lc))
        return u ? { slackId: u.id, display: `<@${u.id}>`, placeholder: false } : { display: `@${s}`, placeholder: true }
    }

    /* ----- delivery plumbing ----- */
    /** A labelled test DM (preview delivery). */
    sendTest(slackId: string, text: string, blocks: unknown[], title: string) { return this.post({ channel: slackId, channelName: `DM · ${this.nameOf(slackId)}`, text, blocks, purpose: "dm", title, recipient: slackId }) }
    private async post(o: { channel: string; channelName: string; text: string; blocks: unknown[]; purpose: Delivery["purpose"]; title: string; leadId?: string; thread?: string; recipient?: string; data?: NotifyData; templateId?: string; mention?: string; note?: string }): Promise<Delivery> {
        const d: Delivery = { id: crypto.randomUUID().slice(0, 8), at: new Date(this.now()).toISOString(), kind: "message", purpose: o.purpose, channel: o.channel, channelName: o.channelName, leadId: o.leadId, title: o.title, status: "failed", attempts: 1, templateId: o.templateId, data: o.data, mention: o.mention, recipient: o.recipient, threadTs: o.thread, note: o.note }
        if (!o.data) { d.blocks = o.blocks; d.text = o.text }
        try {
            if (!this.t.slack) throw new Error("Slack is not connected")
            const r = await postWithRecovery(this.t.slack, o.channel, o.text, o.blocks, undefined, o.thread ? { thread_ts: o.thread } : {})
            d.status = "sent"; d.ts = r.ts; d.channel = r.channel
        } catch (e) {
            const c = classifyFailure(e); d.error = e instanceof SlackError ? e.code : e instanceof Error ? e.message : String(e)
            d.blocks = o.blocks; d.text = o.text   // keep what is needed to resend
            d.status = c.permanent ? "failed" : "queued"
            if (d.status === "queued") this.t.queue.enqueue("delivery.retry", `dlv:${d.id}:1`, { id: d.id }, this.now() + 5_000)
        }
        metrics.inc("tower_deliveries_total", { purpose: d.purpose ?? "channel", status: d.status })
        this.t.s.deliveries.unshift(d); this.t.s.deliveries = this.t.s.deliveries.slice(0, 1000); this.t.save()
        return d
    }
    /** Resend a stored non-channel delivery (DM, reminder, digest, event post). */
    async retryPost(d: Delivery, o: { inWorker?: boolean } = {}): Promise<Delivery> {
        if (!d.blocks || !d.text) { d.status = "failed"; d.error = "nothing stored to resend"; this.t.save(); return d }
        d.attempts++
        try {
            if (!this.t.slack) throw new Error("Slack is not connected")
            const r = await postWithRecovery(this.t.slack, d.channel, d.text, d.blocks, undefined, d.threadTs ? { thread_ts: d.threadTs } : {})
            d.status = "sent"; d.ts = r.ts; d.channel = r.channel; delete d.error; if (d.data) { delete d.blocks; delete d.text }
        } catch (e) {
            const c = classifyFailure(e); d.error = e instanceof SlackError ? e.code : e instanceof Error ? e.message : String(e); d.status = c.permanent ? "failed" : "queued"
            if (d.status === "queued" && !o.inWorker) this.t.queue.enqueue("delivery.retry", `dlv:${d.id}:${d.attempts}`, { id: d.id }, this.now() + 5_000)
        }
        this.t.save(); return d
    }
    channelMessage(leadId: string | undefined, channel?: string) { return leadId ? this.t.s.deliveries.find((d) => d.leadId === leadId && d.purpose === "channel" && d.status === "sent" && d.ts && (!channel || d.channel === channel)) : undefined }

    async route(rule: { channel: string; routing?: Routing }, data: NotifyData) { return resolveRoute(rule, data.ownerId, (id) => this.slackIdFor(id)) }
    /** Owner DM. Held in a queue during quiet hours and skipped past the per-recipient daily cap; returns undefined in both cases. */
    async dm(slackId: string, data: NotifyData, headline = "New lead assigned to you", quiet?: Quiet): Promise<Delivery | undefined> {
        if (quiet && inQuiet(this.now(), this.a.reminders.hours.tz, quiet)) { this.a.queue.push({ slackId, headline, data, at: new Date(this.now()).toISOString(), quiet }); this.t.save(); return undefined }
        if (this.overCap(slackId)) { this.skipNote(`DM to ${this.nameOf(slackId)} skipped: daily cap of ${this.a.limits.dmPerDay} reached`, data.title, data.leadId); return undefined }
        return this.sendDm(slackId, data, headline)
    }
    private async sendDm(slackId: string, data: NotifyData, headline: string) {
        const m = buildMessage(this.t.dmTemplate(headline), data)
        return this.post({ channel: slackId, channelName: `DM · ${this.nameOf(slackId)}`, text: m.text, blocks: m.blocks, purpose: "dm", title: data.title, leadId: data.leadId, recipient: slackId, data, templateId: "dm" })
    }
    overCap(slackId: string) {
        const cap = this.a.limits.dmPerDay; if (!cap) return false
        const today = localParts(this.now(), this.a.reminders.hours.tz).date
        return this.t.s.deliveries.filter((d) => d.recipient === slackId && d.status === "sent" && localParts(Date.parse(d.at), this.a.reminders.hours.tz).date === today).length >= cap
    }
    /** A failed "delivery" row that explains why something was deliberately not sent. */
    private skipNote(note: string, title: string, leadId?: string) {
        this.t.s.deliveries.unshift({ id: crypto.randomUUID().slice(0, 8), at: new Date(this.now()).toISOString(), kind: "action", channel: "", channelName: "(not sent)", leadId, title, status: "failed", attempts: 0, error: note, purpose: "dm" })
        this.t.s.deliveries = this.t.s.deliveries.slice(0, 1000); this.t.save()
    }
    async flushQueue() {
        const q = this.a.queue, keep: typeof q = []
        for (const x of q) { if (inQuiet(this.now(), this.a.reminders.hours.tz, x.quiet)) keep.push(x); else if (!this.overCap(x.slackId)) await this.sendDm(x.slackId, x.data, x.headline) }
        this.a.queue = keep; this.t.save()
    }
    private nameOf(slackId: string) { const p = Object.entries(this.a.people).find(([, v]) => v.slackId === slackId); return this.t.users.find((u) => String(u.id) === p?.[0])?.name ?? slackId }

    /** Repeat submission: thread reply on the original message (default), a fresh message, or nothing. Throttled per lead. */
    async repeat(rule: { id?: string; channel: string; channelName: string; templateId: string; repeat?: RepeatPolicy; routing?: Routing }, data: NotifyData, deliver: () => Promise<Delivery[]>): Promise<Delivery[]> {
        const policy = rule.repeat ?? "thread"
        if (policy === "ignore") return []
        const recent = this.t.s.deliveries.find((d) => d.leadId === data.leadId && d.purpose === "repeat" && d.status === "sent" && this.now() - Date.parse(d.at) < 86_400_000)
        if (recent) return []
        const parent = this.channelMessage(data.leadId, rule.channel)
        if (policy === "thread" && parent?.ts) {
            const who = data.person.name || data.person.email || data.title
            const text = `🔁 Repeat submission from ${who}${data.person.email ? ` <${data.person.email}>` : ""}`.replace(/[<>]/g, "")
            const blocks = [{ type: "section", text: { type: "mrkdwn", text: `🔁 *Repeat submission* from ${esc(who)} · ${data.track === "senior-living" ? "Senior Living" : "Invite"}` } }, { type: "context", elements: [{ type: "mrkdwn", text: "Same person submitted again; answers were updated in Pipedrive. Throttled to one notice per day." }] }]
            return [await this.post({ channel: parent.channel, channelName: parent.channelName, text, blocks, purpose: "repeat", title: data.title, leadId: data.leadId, thread: parent.ts })]
        }
        return deliver()
    }

    /* ----- reminders ----- */
    isClaimed(leadId: string, lead?: { owner_id?: number | null; is_archived?: boolean }) {
        if (this.a.claims[leadId]) return "claimed"
        if (lead?.is_archived) return "archived"
        const base = this.t.ownership.baseline(leadId)   // who the rules assigned at creation (else the default owner)
        if (lead && lead.owner_id != null && lead.owner_id !== base) return "claimed"
        return undefined
    }
    stopReminders(leadId: string, why: string) { const s = (this.a.remind[leadId] ??= { sent: [] }); s.stopped = why; this.t.save() }
    snooze(leadId: string) { const s = (this.a.remind[leadId] ??= { sent: [] }); s.snoozeUntil = new Date(this.now() + this.a.reminders.snoozeMin * 60_000).toISOString(); this.t.save(); return this.a.reminders.snoozeMin }
    tracked() {
        const r = this.a.reminders, now = this.now()
        return this.t.s.deliveries.filter((d) => d.purpose === "channel" && d.status === "sent" && d.leadId && d.leadId !== "sample").map((d) => {
            const st = this.a.remind[d.leadId!] ?? { sent: [] }, mins = r.businessOnly ? businessMinutes(Date.parse(d.at), now, r.hours) : Math.round((now - Date.parse(d.at)) / 60_000)
            const next = r.steps.findIndex((s, i) => !st.sent.includes(i) && s.afterMin > mins)
            return { leadId: d.leadId!, title: d.title, channelName: d.channelName, ageMin: mins, sent: st.sent, stopped: st.stopped, snoozeUntil: st.snoozeUntil, next: next < 0 ? null : { step: next, action: r.steps[next]!.action, inMin: r.steps[next]!.afterMin - mins } }
        })
    }
    async remindTick(force = false): Promise<Delivery[]> {
        const r = this.a.reminders, out: Delivery[] = []
        if ((!r.enabled && !force) || !this.t.slack || !this.t.pd) return out
        const now = this.now(); this.lastRemind = now
        const seen = new Set<string>()   // one reminder stream per lead, anchored on its first channel post
        for (const d of [...this.t.s.deliveries].reverse().filter((x) => x.purpose === "channel" && x.status === "sent" && x.ts && x.leadId && x.leadId !== "sample")) {
            if (seen.has(d.leadId!)) continue; seen.add(d.leadId!)
            const st = (this.a.remind[d.leadId!] ??= { sent: [] })
            if (st.stopped || (st.snoozeUntil && Date.parse(st.snoozeUntil) > now)) continue
            const mins = r.businessOnly ? businessMinutes(Date.parse(d.at), now, r.hours) : Math.round((now - Date.parse(d.at)) / 60_000)
            const due = r.steps.map((s, i) => i).filter((i) => !st.sent.includes(i) && mins >= r.steps[i]!.afterMin)
            if (!due.length) continue
            let lead: any; try { lead = (await this.t.pd.call<any>("GET", `/api/v1/leads/${d.leadId}`)).data } catch (e) { if (e instanceof PipedriveError && e.status === 404) { st.stopped = "deleted"; continue } continue }
            const why = this.isClaimed(d.leadId!, lead); if (why) { st.stopped = why; continue }
            const stepIdx = due.at(-1)!, res = await this.runStep(d, stepIdx, mins); out.push(...res)
            if (res.length && res.every((x) => x.status !== "failed")) st.sent.push(...due)   // queued = accepted by the outbox, which retries it
            else { const tries = (st.tries ??= {}), k = String(stepIdx); tries[k] = (tries[k] ?? 0) + 1; if (tries[k]! >= 3) st.sent.push(...due) }   // a failed send is retried next tick, three times
        }
        this.t.save(); return out
    }
    private async runStep(parent: Delivery, i: number, mins: number): Promise<Delivery[]> {
        const step = this.a.reminders.steps[i]!, lead = parent.leadId!, data = parent.data, out: Delivery[] = []
        this.t.logEvent(lead, "reminder.sent", { data: { action: step.action, afterMin: step.afterMin, mins } })
        const owner = data?.ownerId != null ? await this.slackIdFor(data.ownerId) : undefined
        const btn = (text: string, action_id: string, style?: string) => ({ type: "button", text: { type: "plain_text", text }, action_id, value: JSON.stringify({ lead }), ...(style ? { style } : {}) })
        const actions = { type: "actions", elements: [...(data?.url ? [{ type: "button", text: { type: "plain_text", text: "Open in Pipedrive" }, url: data.url, action_id: "tower_open" }] : []), btn("Claim", "tower_claim", "primary"), btn(`Snooze ${age(this.a.reminders.snoozeMin)}`, "tower_snooze"), btn("Acknowledge", "tower_ack")] }
        const head = `⏰ *Still unclaimed after ${age(mins)}*: ${esc(parent.title)}`
        if (step.action === "thread" || step.action === "escalate") {
            let mention = owner ? `<@${owner}> ` : "", extra = ""
            if (step.action === "escalate") {
                const tgt = await this.resolveTarget(this.a.reminders.escalation.target)
                mention += `${tgt.display} `; if (tgt.placeholder) extra = `\n_Escalation target “${esc(this.a.reminders.escalation.target)}” is not a Slack user yet (placeholder); set a real person or email in Reminders._`
                if (tgt.slackId && data) out.push(await this.post({ channel: tgt.slackId, channelName: `DM · ${this.nameOf(tgt.slackId)}`, text: `Escalation: ${parent.title} unclaimed for ${age(mins)}`, blocks: [{ type: "section", text: { type: "mrkdwn", text: `🚨 *Escalation*: ${esc(parent.title)} has been unclaimed for ${age(mins)}.` } }, actions], purpose: "reminder", title: `escalation DM · ${parent.title}`, leadId: lead, recipient: tgt.slackId, note: `step ${i + 1}` }))
            }
            const text = `${mention}${step.action === "escalate" ? "Escalation: " : "Reminder: "}${parent.title} is still unclaimed`.replace(/[<>]/g, (c) => c)
            out.push(await this.post({ channel: parent.channel, channelName: parent.channelName, text, blocks: [{ type: "section", text: { type: "mrkdwn", text: `${mention}${step.action === "escalate" ? "🚨 *Escalation* · " : ""}${head}${extra}` } }, actions], purpose: "reminder", title: `${step.action} · ${parent.title}`, leadId: lead, thread: parent.ts, note: `step ${i + 1}` }))
        } else if (owner && !this.overCap(owner)) {
            out.push(await this.post({ channel: owner, channelName: `DM · ${this.nameOf(owner)}`, text: `Still unclaimed: ${parent.title}`, blocks: [{ type: "section", text: { type: "mrkdwn", text: head } }, actions], purpose: "reminder", title: `dm · ${parent.title}`, leadId: lead, recipient: owner, note: `step ${i + 1}` }))
        } else out.push(await this.post({ channel: parent.channel, channelName: parent.channelName, text: `Reminder: ${parent.title} is still unclaimed (owner has no Slack match)`, blocks: [{ type: "section", text: { type: "mrkdwn", text: `${head}\n_No DM was sent (the owner has no matching Slack user, or has reached the daily DM cap), so this went to the thread._` } }, actions], purpose: "reminder", title: `dm→thread · ${parent.title}`, leadId: lead, thread: parent.ts, note: `step ${i + 1}` }))
        return out
    }

    /* ----- digest ----- */
    private digestChannel() { const d = this.a.digest; if (d.channel) return { id: d.channel, name: d.channelName }; const r = this.t.s.rules.find((x) => x.enabled); return r ? { id: r.channel, name: r.channelName } : undefined }
    async digestRun(o: { force?: boolean; preview?: boolean } = {}): Promise<{ delivery?: Delivery; blocks: unknown[]; text: string; skipped?: string }> {
        const d = this.a.digest, now = this.now(); const l = localParts(now, this.a.reminders.hours.tz)
        const ch = this.digestChannel()
        if (!o.force && !o.preview) {
            if (!d.enabled) return { blocks: [], text: "", skipped: "digest is off" }
            if (!d.days.includes(l.dow) || l.hour < d.hour) return { blocks: [], text: "", skipped: "not due" }
            if (this.a.lastDigestDay === l.date) return { blocks: [], text: "", skipped: "already sent today" }
        }
        if (!this.t.pd) throw new Error("Connect Pipedrive first.")
        const { rows } = await listRequests(this.t.pd, this.t.s.mapping, {})
        const open = rows.filter((r) => !r.archived), unclaimed = open.filter((r) => !this.a.claims[r.id] && (r.ownerId == null || r.ownerId === this.t.ownership.baseline(r.id))).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        const byTrack = (xs: RequestRow[]) => `${xs.filter((r) => r.track === "invite").length} invite · ${xs.filter((r) => r.track === "senior-living").length} Senior Living`
        const line = (r: RequestRow) => `• ${r.url ? `<${r.url}|${esc(r.title)}>` : esc(r.title)} · ${age(Math.max(1, Math.round((now - Date.parse(r.createdAt.includes("T") ? r.createdAt : r.createdAt.replace(" ", "T") + "Z")) / 60_000)))} old`
        const blocks: unknown[] = [{ type: "header", text: { type: "plain_text", text: "Leads digest" } }, { type: "section", fields: [{ type: "mrkdwn", text: `*Open*\n${open.length} (${byTrack(open)})` }, { type: "mrkdwn", text: `*Unclaimed*\n${unclaimed.length} (${byTrack(unclaimed)})` }] }]
        if (unclaimed.length) blocks.push({ type: "section", text: { type: "mrkdwn", text: `*Oldest unclaimed*\n${unclaimed.slice(0, 10).map(line).join("\n")}${unclaimed.length > 10 ? `\n…and ${unclaimed.length - 10} more` : ""}`.slice(0, 2900) } })
        else blocks.push({ type: "section", text: { type: "mrkdwn", text: "Nothing unclaimed. 🎉" } })
        const week = Object.entries(this.a.claims).filter(([, c]) => now - Date.parse(c.at) < 7 * 86_400_000).map(([id, c]) => { const d = this.t.s.deliveries.find((x) => x.leadId === id && x.purpose === "channel"); return d ? (Date.parse(c.at) - Date.parse(d.at)) / 60_000 : undefined }).filter((x): x is number => x !== undefined && x >= 0).sort((p, q) => p - q)
        if (week.length) blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: `Claimed in the last 7 days: ${week.length} · median time to claim ${age(Math.max(1, Math.round(week[Math.floor(week.length / 2)]!)))}` }] })
        const text = `Leads digest: ${open.length} open, ${unclaimed.length} unclaimed`
        if (o.preview) return { blocks, text }
        if (!ch) throw new Error("Choose a digest channel (or enable a Slack rule).")
        const delivery = await this.post({ channel: ch.id, channelName: ch.name, text, blocks, purpose: "digest", title: text }); if (delivery.status === "sent") { this.a.lastDigestDay = l.date; this.t.save() }
        return { delivery, blocks, text }
    }

    /* ----- Pipedrive events: polling + webhook ----- */
    /** Remember a write the tower just made (field -> value it set; undefined = any value) so the poller/webhook does not announce it back. */
    noteWrite(entityId: string | number, fields: Record<string, unknown>, ttlMs = 300_000, entity: "lead" | "deal" = "lead") {
        const k = `${entity}:${entityId}`, m = this.recent.get(k) ?? new Map(); for (const [f, v] of Object.entries(fields)) m.set(f, { until: this.now() + ttlMs, value: v === undefined ? undefined : String(v) }); this.recent.set(k, m)
    }
    private isEcho(entity: string, id: string | number, field: string, to: unknown) {
        const e = this.recent.get(`${entity}:${id}`)?.get(field)
        return !!e && e.until > this.now() && (e.value === undefined || e.value === String(to))
    }
    private dedupe(id: string) { if (this.seen.includes(id)) return true; this.seen.push(id); if (this.seen.length > 500) this.seen.shift(); return false }
    private wantsDeals() { return this.a.events.rules.some((r) => r.enabled && r.kinds.some((k) => k.startsWith("deal."))) }
    /** Polling state lives in the persisted automation state, so a restart resumes (catch-up from the saved cursor) instead of re-baselining. */
    private ps() { return (this.a.poll ??= { snap: {}, dealSnap: {} }) }
    async poll(o: { force?: boolean } = {}): Promise<{ events: number; baseline: boolean; tokens?: number }> {
        const pd = this.t.pd; if (!pd) throw new Error("Connect Pipedrive first.")
        const st: NonNullable<AutoState["poll"]> = this.ps(), startedAt = this.now(), before = pd.meter.tokens, first = !st.since
        const { rows, users } = await listRequests(pd, this.t.s.mapping, { includeArchived: true, updatedSince: first ? undefined : st.since }); this.t.users = users
        const evs: PdEvent[] = []
        for (const r of rows) {
            const prev = st.snap[r.id], cur = { ownerId: r.ownerId, labels: [...r.labels].sort().join("|"), archived: r.archived, title: r.title }
            st.snap[r.id] = cur
            if (first) continue
            const base = { source: "poll" as const, entity: "lead" as const, entityId: r.id, title: r.title, url: r.url, ownerId: r.ownerId, at: r.updatedAt, ours: true }
            const mk = (kind: string, changes: PdEvent["changes"]) => evs.push({ ...base, id: `lead:${r.id}:${kind}:${JSON.stringify(changes.map((c) => c.to))}:${r.updatedAt}`, kind, changes })
            if (!prev) { if (!r.archived && !this.t.s.deliveries.some((d) => d.leadId === r.id)) mk("lead.created", []); continue }
            if (prev.ownerId !== cur.ownerId) mk("lead.owner_changed", [{ field: "owner_id", from: prev.ownerId, to: cur.ownerId }])
            if (prev.labels !== cur.labels) mk("lead.labels_changed", [{ field: "label_ids", from: prev.labels, to: cur.labels }])
            if (prev.archived !== cur.archived) mk(cur.archived ? "lead.archived" : "lead.unarchived", [{ field: "is_archived", from: prev.archived, to: cur.archived }])
        }
        if (this.wantsDeals()) {
            if (first || !st.dealsSince) st.dealsSince = new Date(startedAt - 60_000).toISOString()
            else {
                let cursor: string | undefined, pages = 0
                do {
                    const r: { data: any[]; extra?: any } = await pd.call<any[]>("GET", "/api/v2/deals", { query: { updated_since: st.dealsSince, limit: 100, cursor } }); cursor = r.extra?.next_cursor ?? undefined; pages++
                    for (const dl of r.data ?? []) {
                        const k = String(dl.id), prev = st.dealSnap[k]; st.dealSnap[k] = { stage: dl.stage_id, status: dl.status, owner: dl.owner_id }
                        const base = { source: "poll" as const, entity: "deal" as const, entityId: dl.id, title: String(dl.title ?? `Deal ${dl.id}`), url: `https://${pd.creds.companyDomain}.pipedrive.com/deal/${dl.id}`, ownerId: dl.owner_id ?? null, at: String(dl.update_time ?? ""), ours: OURS_TITLE.test(String(dl.title ?? "")) }
                        if (!prev) { if (String(dl.add_time ?? "") >= new Date(Date.parse(st.dealsSince)).toISOString().slice(0, 19).replace("T", " ")) evs.push({ ...base, id: `deal:${dl.id}:created`, kind: "deal.created", changes: [] }); continue }
                        if (prev.stage !== dl.stage_id) evs.push({ ...base, id: `deal:${dl.id}:stage:${dl.stage_id}:${base.at}`, kind: "deal.stage_changed", changes: [{ field: "stage_id", from: prev.stage, to: dl.stage_id }] })
                        if (prev.status !== dl.status) evs.push({ ...base, id: `deal:${dl.id}:status:${dl.status}:${base.at}`, kind: "deal.status_changed", changes: [{ field: "status", from: prev.status, to: dl.status }] })
                    }
                } while (cursor && pages < 5)
                st.dealsSince = new Date(startedAt - 60_000).toISOString()
            }
        }
        st.since = new Date(startedAt - 60_000).toISOString(); this.lastPoll = startedAt; this.t.pollDirty = true; this.t.save()
        for (const e of evs) await this.onEvent(e)
        return { events: evs.length, baseline: first, tokens: pd.meter.tokens - before }
    }
    resetPolling() { this.a.poll = { snap: {}, dealSnap: {} }; this.t.pollDirty = true; this.t.save() }

    /** Dispatch one normalized event to matching rules. Duplicates and echoes of our own writes are dropped. */
    async onEvent(e: PdEvent): Promise<Delivery[]> {
        const note = (n: string, delivered = 0) => { this.eventLog.unshift({ at: new Date(this.now()).toISOString(), kind: e.kind, title: e.title, source: e.source, delivered, note: n }); this.eventLog.length = Math.min(this.eventLog.length, 100) }
        if (this.dedupe(e.id)) { note("duplicate (already handled)"); return [] }
        if (e.changes.length && e.changes.every((c) => this.isEcho(e.entity, e.entityId, c.field, c.to))) { note("echo of a change made by the tower"); return [] }
        if (e.entity === "lead") {   // timeline, and a change of owner away from the assigned owner counts as a claim
            this.t.logEvent(String(e.entityId), e.kind, { data: { changes: e.changes, source: e.source } })
            if (e.kind === "lead.owner_changed" && e.ownerId != null && e.ownerId !== this.t.ownership.baseline(String(e.entityId))) this.t.lifecycle.advance(String(e.entityId), "claimed", { actor: this.t.users.find((u) => u.id === Number(e.ownerId))?.name, note: "owner changed in Pipedrive" })
        }
        const out: Delivery[] = []
        for (const rule of this.a.events.rules) {
            if (!rule.enabled || !rule.kinds.includes(e.kind)) continue
            if (e.entity !== "lead" && (rule.scope ?? "ours") === "ours" && !e.ours) continue   // deals/notes from the rest of the account are opt-in (scope: all)
            const ownerSlack = e.ownerId != null ? await this.slackIdFor(Number(e.ownerId)) : undefined
            const fields = e.changes.map((c) => ({ type: "mrkdwn", text: `*${esc(c.field.replace(/_/g, " "))}*\n${esc(this.fmt(c.field, c.from))} → ${esc(this.fmt(c.field, c.to))}` }))
            const mention = rule.mentionOwner && ownerSlack ? `<@${ownerSlack}> ` : ""
            const blocks: unknown[] = [{ type: "header", text: { type: "plain_text", text: KIND_TITLE[e.kind] ?? e.kind } }, { type: "section", text: { type: "mrkdwn", text: `${mention}${e.url ? `<${e.url}|${esc(e.title)}>` : esc(e.title)}` } }]
            if (fields.length) blocks.push({ type: "section", fields: fields.slice(0, 10) })
            blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: `Pipedrive · via ${e.source === "poll" ? "polling" : "webhook"}` }] })
            const text = `${KIND_TITLE[e.kind] ?? e.kind}: ${e.title}`.replace(/[<>]/g, "")
            const parent = rule.thread && e.entity === "lead" ? this.channelMessage(String(e.entityId), rule.channel) : undefined
            out.push(await this.post({ channel: parent?.channel ?? rule.channel, channelName: parent?.channelName ?? rule.channelName, text: mention + text, blocks, purpose: "pipedrive", title: `${e.kind} · ${e.title}`, leadId: e.entity === "lead" ? String(e.entityId) : undefined, thread: parent?.ts }))
            if (rule.dmOwner && ownerSlack && ["lead.owner_changed", "lead.created", "deal.created", "deal.stage_changed"].includes(e.kind)) out.push(await this.post({ channel: ownerSlack, channelName: `DM · ${this.nameOf(ownerSlack)}`, text, blocks, purpose: "pipedrive", title: `DM ${e.kind} · ${e.title}`, recipient: ownerSlack }))
        }
        note(out.length ? "" : "no matching rule", out.length); return out
    }
    private fmt(field: string, v: unknown) {
        if (v == null || v === "") return "none"
        if (field === "owner_id") return this.t.users.find((u) => u.id === Number(v))?.name ?? `user ${v}`
        if (field === "stage_id") return `stage ${v}`
        if (field === "label_ids" && typeof v === "string") return v.replace(/\|/g, ", ")
        return typeof v === "object" ? JSON.stringify(v).slice(0, 80) : String(v)
    }

    /* webhook transport (needs a public URL: tunnel it; the polling transport needs nothing) */
    webhookAuthOk(header: string | undefined) {
        const w = this.a.events.webhook; if (!w.enabled || !w.user || !w.password) return false
        const m = /^Basic (.+)$/i.exec(header ?? ""); if (!m) return false
        const got = Buffer.from(m[1]!, "base64").toString(), want = `${w.user}:${w.password}`
        return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want))
    }
    async receiveWebhook(authHeader: string | undefined, body: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
        if (!this.a.events.webhook.enabled) return { status: 404, body: { error: "webhook receiver is off" } }
        if (!this.webhookAuthOk(authHeader)) return { status: 401, body: { error: "bad credentials" } }
        let ev: WebhookEvent; try { ev = parseWebhookEvent(body) } catch (e) { return { status: 400, body: { error: e instanceof WebhookError ? e.problems : String(e) } } }
        const domain = this.t.pd?.creds.companyDomain, ours = this.ours()
        const e = fromWebhook(ev, { domain, isOurs: ours })
        if (!e) { this.eventLog.unshift({ at: new Date(this.now()).toISOString(), kind: `${ev.entity}.${ev.action}`, title: String(ev.data?.title ?? ev.entityId ?? ""), source: "webhook", delivered: 0, note: "not a tracked event" }); return { status: 200, body: { ok: true, ignored: true } } }
        const out = await this.onEvent(e).catch(() => [])   // always 2xx: a Slack failure is ours to log, and a non-2xx would only make Pipedrive retry
        return { status: 200, body: { ok: true, delivered: out.length } }
    }
    /** "Ours" = a lead with one of our labels or our title prefix; a deal converted from one (it keeps the title); a note on a lead we posted about. */
    private ours() {
        const ids = new Set(Object.values(this.t.s.mapping?.labelIds ?? {})), known = new Set(this.t.s.deliveries.map((d) => d.leadId).filter(Boolean) as string[])
        return (entity: string, d: Record<string, any>) => {
            if (entity === "note") return !!d.lead_id && known.has(String(d.lead_id))
            return (Array.isArray(d.label_ids) && d.label_ids.some((x: string) => ids.has(x))) || OURS_TITLE.test(String(d.title ?? "")) || (entity === "lead" && !ids.size)
        }
    }
    async webhookList() { if (!this.t.pd) throw new Error("Connect Pipedrive first."); return (await this.t.pd.call<any[]>("GET", "/api/v1/webhooks")).data }
    /** All-or-nothing: if any of the three subscriptions fails, the ones already created are removed. Re-registering replaces the old set and keeps the password. */
    async webhookCreate(url: string) {
        if (!this.t.pd) throw new Error("Connect Pipedrive first.")
        if (!/^https:\/\//.test(url)) throw new Error("subscription_url must be a public https URL (Pipedrive cannot reach localhost; use a tunnel).")
        const w = this.a.events.webhook, pw = w.password ?? crypto.randomUUID().replace(/-/g, "")
        for (const id of w.ids) await this.t.pd.call("DELETE", `/api/v1/webhooks/${id}`).catch(() => undefined)
        const made: number[] = []
        try {
            for (const obj of ["lead", "deal", "note"]) { const r = await this.t.pd.call<any>("POST", "/api/v1/webhooks", { body: { subscription_url: url, event_action: "*", event_object: obj, name: `Budy tower · ${obj}`, version: "2.0", http_auth_user: "tower", http_auth_password: pw } }); made.push(r.data.id) }
        } catch (e) { for (const id of made) await this.t.pd.call("DELETE", `/api/v1/webhooks/${id}`).catch(() => undefined); w.ids = []; w.enabled = false; this.t.save(); throw e }
        Object.assign(w, { user: "tower", password: pw, url, enabled: true, ids: made }); this.t.save(); return { ids: made, url }
    }
    async webhookDelete() { if (!this.t.pd) throw new Error("Connect Pipedrive first."); const w = this.a.events.webhook; for (const id of w.ids) await this.t.pd.call("DELETE", `/api/v1/webhooks/${id}`).catch(() => undefined); w.ids = []; w.enabled = false; delete w.password; this.t.save() }

    /** Validated, merged settings update (the only write path for the Automation tab). */
    applySettings(input: unknown): AutoState {
        const r = settingsSchema.safeParse(input); if (!r.success) throw new Error(r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))
        const b = r.data, a = this.a
        let reminders = a.reminders
        if (b.reminders) { const x = b.reminders; reminders = { ...a.reminders, ...x, steps: x.steps ? [...x.steps].sort((p, q) => p.afterMin - q.afterMin) : a.reminders.steps, hours: { ...a.reminders.hours, ...x.hours }, escalation: { ...a.reminders.escalation, ...x.escalation } } as AutoState["reminders"] }
        if (reminders.hours.start >= reminders.hours.end) throw new Error("reminders.hours: start must be before end")   // validate before mutating anything
        a.reminders = reminders
        if (b.digest) a.digest = { ...a.digest, ...b.digest }
        if (b.limits) a.limits = { ...a.limits, ...b.limits }
        if (b.alerts) a.alerts = { ...a.alerts, ...b.alerts }
        if (b.lifecycle) a.lifecycle = { ...a.lifecycle, ...b.lifecycle, confirmation: { ...a.lifecycle.confirmation, ...b.lifecycle.confirmation }, invite: { ...a.lifecycle.invite, ...b.lifecycle.invite } }
        if (b.privacy) a.privacy = { ...a.privacy, ...b.privacy }
        if (b.ownership) a.ownership = { ...a.ownership, ...b.ownership, rules: (b.ownership.rules as OwnRule[] | undefined) ?? a.ownership.rules }
        if (b.events) { if (b.events.poll) a.events.poll = { ...a.events.poll, ...b.events.poll }; if (b.events.rules) a.events.rules = b.events.rules as PdEventRule[] }
        this.t.save(); return a
    }

    /* ----- explain / dry run ----- */
    /** What would happen for a lead (or a sample): per rule whether it posts and why not, who is pinged, and when each reminder step is due. Posts nothing. */
    async dryRun(leadId?: string) {
        let data: NotifyData = sampleData("senior-living"), createdMs = this.now()
        if (leadId && this.t.pd) { const { rows } = await listRequests(this.t.pd, this.t.s.mapping, { includeArchived: true }); const row = rows.find((x) => x.id === leadId); if (!row) throw new Error("Lead not found"); data = { ...fromRow(row), ownerId: row.ownerId ?? undefined }; createdMs = Date.parse(row.createdAt.includes("T") ? row.createdAt : row.createdAt.replace(" ", "T") + "Z") || createdMs }
        else if (data.ownerId == null) data = { ...data, ownerId: this.defaultOwner().id }
        const rules = []
        for (const rule of this.t.s.rules as Rule[]) {
            const why: string[] = []
            if (!rule.enabled) why.push("rule is disabled")
            if (!rule.events.includes("new")) why.push("rule does not listen for new submissions")
            if (rule.tracks.length && !rule.tracks.includes(data.track as never)) why.push(`track ${data.track} is not in the rule's tracks`)
            if (rule.verifiedOnly && !data.verified) why.push("rule is verified-only and this lead is unverified")
            const route = await this.route(rule, data)
            if (route.skip) why.push("owner has no Slack match and the fallback is skip")
            const q = route.quiet && inQuiet(this.now(), this.a.reminders.hours.tz, route.quiet)
            rules.push({ id: rule.id, name: rule.name, wouldPost: why.length === 0, reasons: why, channel: route.channel, ping: route.mentionText, dm: route.dm ? { to: this.nameOf(route.dm), held: !!q, capped: this.overCap(route.dm) } : null, notes: route.notes, repeat: rule.repeat ?? "thread" })
        }
        const r = this.a.reminders, ownership = await this.t.ownership.explain({ track: data.track, verified: data.verified, answers: data.answers })
        return { lead: { id: data.leadId, title: data.title, owner: data.ownerName, ownerId: data.ownerId }, rules, ownership: { ownerId: ownership.ownerId, owner: ownership.ownerId != null ? this.t.users.find((u) => u.id === ownership.ownerId)?.name : undefined, steps: ownership.steps },  reminders: { enabled: r.enabled, steps: r.steps.map((st) => ({ afterMin: st.afterMin, action: st.action, dueAt: new Date(dueAt(createdMs, st.afterMin, r.hours, r.businessOnly)).toISOString() })) } }
    }

    /* ----- readiness ----- */
    async readiness(): Promise<{ id: string; label: string; status: "ok" | "warn" | "fail" | "info"; detail: string; fix?: string }[]> {
        const out: Awaited<ReturnType<Automation["readiness"]>> = [], add = (id: string, label: string, status: "ok" | "warn" | "fail" | "info", detail: string, fix?: string) => out.push({ id, label, status, detail, fix })
        const t = this.t
        add("pd", "Pipedrive connected", t.pd ? "ok" : "fail", t.pd ? `${t.pd.creds.companyDomain}${t.pdDemo ? " (demo)" : ""}` : "not connected", t.pd ? undefined : "Connect Pipedrive in the header banner.")
        add("slack", "Slack connected", t.slack ? "ok" : "fail", t.slack ? `${t.slackInfo?.team ?? ""}${t.slackDemo ? " (demo)" : ""}` : "not connected", t.slack ? undefined : "Connect Slack in the Slack alerts tab.")
        add("mapping", "Pipedrive setup done (labels, fields, default owner)", t.s.mapping ? "ok" : "warn", t.s.mapping ? `default owner: ${this.defaultOwner().name ?? this.defaultOwner().id ?? "unknown until Pipedrive is connected"}` : "no mapping", t.s.mapping ? undefined : "Run Pipedrive setup.")
        if (t.slack && t.pd) {
            const me = t.pdMe?.email
            if (me) try { await t.slack.lookupByEmail(me); add("scope.email", "Slack scope users:read.email", "ok", "users.lookupByEmail works") } catch (e) {
                const code = e instanceof SlackError ? e.code : String(e)
                add("scope.email", "Slack scope users:read.email", code === "users_not_found" ? "warn" : "fail", code, code === "missing_scope" ? "Add users:read.email to the app, reinstall it, update the bot token." : code === "users_not_found" ? "Your Pipedrive email has no Slack match; fine if emails differ, set an override in People." : undefined)
            }
            const list = await this.listSlackUsers(); add("scope.list", "Slack scope users:read (users.list)", list.length ? "ok" : "warn", `${list.length} Slack users`, list.length ? undefined : "Add users:read so escalation names can be resolved.")
            const people = (await this.people()).filter((p) => p.active), un = people.filter((p) => !p.slackId)
            add("people", "Pipedrive users matched to Slack", un.length === 0 ? "ok" : "warn", `${people.length - un.length}/${people.length} matched${un.length ? `; unmatched: ${un.map((u) => u.name).join(", ")}` : ""}`, un.length ? "Set a manual override in People for each unmatched owner." : undefined)
            const tgt = await this.resolveTarget(this.a.reminders.escalation.target)
            add("escalation", "Escalation target resolves to a Slack user", tgt.placeholder ? "warn" : "ok", tgt.placeholder ? `“${this.a.reminders.escalation.target}” is a placeholder` : tgt.display, tgt.placeholder ? "Enter a real name, email or Slack ID in Reminders." : undefined)
        }
        add("dm", "DMs to owners", "info", "chat.postMessage to a user id opens the bot DM; it needs chat:write only. Unproven until the live check (stage 11) runs.")
        add("scheduler", "Scheduler running", this.timer ? "ok" : "warn", this.timer ? "ticks every minute" : "not started (starts with the server)", this.timer ? undefined : "Restart the server.")
        add("reminders", "Reminders", this.a.reminders.enabled ? "ok" : "info", this.a.reminders.enabled ? `${this.a.reminders.steps.length} steps, ${this.a.reminders.businessOnly ? "business hours" : "wall clock"} in ${this.a.reminders.hours.tz}` : "off")
        add("poll", "Pipedrive polling", this.a.events.poll.enabled ? (this.a.poll?.since ? "ok" : "warn") : "info", this.a.events.poll.enabled ? (this.a.poll?.since ? `baseline set; last cursor ${this.a.poll.since}` : "no baseline yet") : "off", this.a.events.poll.enabled && !this.a.poll?.since ? "Click Poll now once to capture the baseline." : undefined)
        const w = this.a.events.webhook
        add("webhook", "Webhook receiver", w.enabled ? (w.password ? "ok" : "warn") : "info", w.enabled ? `${w.ids.length} subscriptions → ${w.url ?? "?"}${w.password ? "" : " (password not remembered: re-register)"}` : "off (optional; needs a public https URL)", w.enabled && !w.password ? "Register again to mint a new password." : undefined)
        return out
    }
    /** Prove a public URL (tunnel) reaches this receiver: an unauthenticated probe must come back 401 (or 404 when the receiver is still off) from this app. */
    async webhookCheck(url: string): Promise<{ reachable: boolean; detail: string }> {
        let u: URL; try { u = new URL(url) } catch { throw new Error("Not a URL.") }
        if (u.protocol !== "https:") throw new Error("Pipedrive only calls https URLs.")
        if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[?::1)/i.test(u.hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(u.hostname)) throw new Error("That is a private address; Pipedrive cannot reach it. Use the tunnel's public URL.")
        try {
            const r = await this.t.fetchImpl()(u.toString(), { method: "POST", headers: { "content-type": "application/json", authorization: "Basic " + Buffer.from("probe:probe").toString("base64") }, body: "{}", signal: AbortSignal.timeout(8000) })
            const j = (await r.json().catch(() => ({}))) as { error?: string }
            if (r.status === 401 && j.error === "bad credentials") return { reachable: true, detail: "Reached the receiver (401 for the probe, as expected)." }
            if (r.status === 404 && j.error === "webhook receiver is off") return { reachable: true, detail: "Reached this app; the receiver is off until you register." }
            return { reachable: false, detail: `The URL answered ${r.status}, but not from this receiver. Check the tunnel target and path.` }
        } catch (e) { return { reachable: false, detail: `No answer: ${e instanceof Error ? e.message : String(e)}` } }
    }

    /* ----- scheduler ----- */
    private ticking = false
    async tick() {
        if (this.ticking) return   // a slow tick must not overlap the next one (double reminders)
        this.ticking = true
        try {
            const now = this.now(), a = this.a
            if (a.queue.length) await this.flushQueue().catch(() => undefined)
            if (a.reminders.enabled && now - this.lastRemind >= a.reminders.tickMin * 60_000) await this.remindTick().catch(() => undefined)
            if (a.digest.enabled) await this.digestRun().catch(() => undefined)
            if (a.events.poll.enabled && this.t.pd && now - this.lastPoll >= a.events.poll.intervalMin * 60_000) await this.poll().catch(() => undefined)
            this.prune()
        } finally { this.ticking = false }
    }
    /** Drop reminder state for leads that no longer have a delivery, and stale snapshots of unknown leads' echo windows. */
    prune() {
        const live = new Set(this.t.s.deliveries.map((d) => d.leadId).filter(Boolean) as string[])
        for (const k of Object.keys(this.a.remind)) if (!live.has(k)) delete this.a.remind[k]
        for (const k of Object.keys(this.a.claims)) if (!live.has(k)) delete this.a.claims[k]
        this.t.ownership.prune(live)
        for (const [k, m] of this.recent) { for (const [f, e] of m) if (e.until < this.now()) m.delete(f); if (!m.size) this.recent.delete(k) }
    }
    private timer?: ReturnType<typeof setInterval>
    start(ms = 60_000) { this.stop(); this.timer = setInterval(() => void this.tick(), ms); this.timer.unref?.() }
    stop() { if (this.timer) clearInterval(this.timer); this.timer = undefined }
}
export type { Template }
