/* Configuration workflow: presets, a draft you can review as a diff, publish (with the readiness gate), a version history
   and undo. "Config" = the Automation settings (reminders, digest, limits, alerts, polling rules, ownership, lifecycle,
   privacy) plus the Slack rules and templates. Runtime state (cursors, claims, reminder progress) is never part of it. */
import { settingsSchema, type AutoState } from "./automation.ts"
import { buildMessage, sampleData } from "./messages.ts"
import type { Tower } from "./service.ts"

export type Config = { auto: Record<string, any>; rules: unknown[]; templates: unknown[] }
export type Change = { path: string; from: unknown; to: unknown }
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x ?? null))

export const PRESETS: Record<string, { name: string; description: string; settings: Record<string, any> }> = {
    "sales-sla": { name: "Sales SLA", description: "Fast follow-up for a sales team: nudge in the thread after 30 business minutes, DM the owner at 2 hours, escalate at 1 day. Weekday digest at 9.", settings: { reminders: { enabled: true, businessOnly: true, steps: [{ afterMin: 30, action: "thread" }, { afterMin: 120, action: "dm" }, { afterMin: 1440, action: "escalate" }] }, digest: { enabled: true, hour: 9, days: [1, 2, 3, 4, 5] }, limits: { dmPerDay: 10 }, lifecycle: { noResponseDays: 14 } } },
    "light-touch": { name: "Light touch", description: "Quiet by default: one thread nudge after 4 business hours, no DMs or escalation, no digest, at most 3 DMs a day per person.", settings: { reminders: { enabled: true, businessOnly: true, steps: [{ afterMin: 240, action: "thread" }] }, digest: { enabled: false }, limits: { dmPerDay: 3 }, lifecycle: { noResponseDays: 21 } } },
    "off": { name: "Everything off", description: "Turn reminders, digest and polling off. Posting new requests to Slack is controlled by the Slack rules and is not changed.", settings: { reminders: { enabled: false }, digest: { enabled: false }, events: { poll: { enabled: false } } } },
}
/** Leaf-level differences, `to` taken from `b`; arrays compare as a whole. Only keys present in `b` count (a partial draft changes only what it names). */
export function diffObjects(a: any, b: any, path = ""): Change[] {
    if (b && typeof b === "object" && !Array.isArray(b) && a && typeof a === "object" && !Array.isArray(a)) return Object.keys(b).flatMap((k) => diffObjects(a[k], b[k], path ? `${path}.${k}` : k))
    return JSON.stringify(a) === JSON.stringify(b) ? [] : [{ path, from: a, to: b }]
}
const merge = (a: any, b: any): any => (b && typeof b === "object" && !Array.isArray(b) && a && typeof a === "object" && !Array.isArray(a) ? { ...a, ...Object.fromEntries(Object.keys(b).map((k) => [k, merge(a[k], b[k])])) } : clone(b))
const ENABLERS = [["reminders.enabled", "Reminders"], ["digest.enabled", "Digest"], ["events.poll.enabled", "Pipedrive polling"]] as const
const get = (o: any, path: string) => path.split(".").reduce((x, k) => x?.[k], o)

export class ConfigService {
    constructor(private t: Tower) {}
    private get db() { return this.t.db }
    /** What the config looks like now. */
    snapshot(): Config {
        const a = this.t.s.auto as AutoState, o = a.ownership
        return clone({ auto: { reminders: a.reminders, digest: a.digest, limits: a.limits, alerts: a.alerts, events: { poll: a.events.poll, rules: a.events.rules }, ownership: { rules: o.rules, fallback: o.fallback, pool: o.pool, away: o.away }, lifecycle: a.lifecycle, privacy: a.privacy }, rules: this.t.s.rules, templates: this.t.s.templates })
    }
    saveVersion(actor: string, kind: string) {
        this.db.run("INSERT INTO settings_versions (at, actor, kind, json) VALUES (?, ?, ?, ?)", new Date(this.t.now()).toISOString(), actor, kind, JSON.stringify(this.snapshot()))
        this.db.run("DELETE FROM settings_versions WHERE id NOT IN (SELECT id FROM settings_versions ORDER BY id DESC LIMIT 50)")
    }
    versions(limit = 20) { return this.db.all<{ id: number; at: string; actor: string; kind: string }>("SELECT id, at, actor, kind FROM settings_versions ORDER BY id DESC LIMIT ?", limit) }
    private restore(c: Config) { this.t.automation.applySettings(c.auto); this.t.s.rules = c.rules as never; this.t.s.templates = c.templates as never; this.t.save() }
    /** Put back the state saved before the most recent change. The restored version is consumed, so Undo can be repeated. */
    undo(actor: string) {
        const v = this.db.get<{ id: number; json: string; kind: string; at: string }>("SELECT * FROM settings_versions ORDER BY id DESC LIMIT 1"); if (!v) throw new Error("Nothing to undo")
        this.restore(JSON.parse(v.json)); this.db.run("DELETE FROM settings_versions WHERE id = ?", v.id)
        return { undid: v.kind, savedAt: v.at, by: actor }
    }

    /* ----- readiness gate: a feature that posts to Slack cannot be switched on while the basics are broken ----- */
    async gate(next: Config): Promise<{ id: string; label: string; detail: string; fix?: string }[]> {
        const turningOn = ENABLERS.filter(([p]) => get(next.auto, p) === true && get(this.snapshot().auto, p) !== true); if (!turningOn.length) return []
        const bad = (await this.t.automation.readiness()).filter((x) => x.status === "fail")
        return bad.map((x) => ({ id: x.id, label: x.label, detail: x.detail, fix: x.fix }))
    }

    /* ----- draft ----- */
    draft(): { auto?: Record<string, any>; rules?: unknown[]; templates?: unknown[]; preset?: string; by?: string; at?: string } | undefined { return this.db.kvGet("config.draft") }
    setDraft(actor: string, d: { auto?: Record<string, any>; rules?: unknown[]; templates?: unknown[]; preset?: string }) {
        const auto = d.preset ? PRESETS[d.preset]?.settings : d.auto; if (d.preset && !auto) throw new Error("Unknown preset")
        if (auto) { const r = settingsSchema.safeParse(auto); if (!r.success) throw new Error(r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")) }
        if (d.rules && !Array.isArray(d.rules)) throw new Error("rules must be a list"); if (d.templates && !Array.isArray(d.templates)) throw new Error("templates must be a list")
        this.db.kvSet("config.draft", { auto, rules: d.rules, templates: d.templates, preset: d.preset, by: actor, at: new Date(this.t.now()).toISOString() })
        return this.diff()
    }
    discard() { this.db.kvDel("config.draft") }
    /** The draft as a list of changes against what is live, in human terms. */
    diff(): { draft: boolean; by?: string; at?: string; preset?: string; changes: Change[] } {
        const d = this.draft(); if (!d) return { draft: false, changes: [] }
        const live = this.snapshot(), changes = [...(d.auto ? diffObjects(live.auto, d.auto, "") : []), ...(d.rules ? diffObjects({ rules: live.rules }, { rules: d.rules }) : []), ...(d.templates ? diffObjects({ templates: live.templates }, { templates: d.templates }) : [])]
        return { draft: true, by: d.by, at: d.at, preset: d.preset, changes }
    }
    async publish(actor: string) {
        const d = this.draft(); if (!d) throw new Error("There is no draft to publish")
        const live = this.snapshot(), next: Config = { auto: d.auto ? merge(live.auto, d.auto) : live.auto, rules: (d.rules ?? live.rules) as never, templates: (d.templates ?? live.templates) as never }
        const blockers = await this.gate(next); if (blockers.length) throw Object.assign(new Error("Fix these before turning features on: " + blockers.map((b) => `${b.label} (${b.fix ?? b.detail})`).join("; ")), { status: 409, blockers })
        const changes = this.diff().changes
        this.saveVersion(actor, d.preset ? `preset ${d.preset}` : "publish")
        try { this.restore(next) } catch (e) { this.undo(actor); throw e }   // an invalid draft leaves the live config untouched
        this.discard(); return { published: changes.length, changes }
    }

    /* ----- previews: exactly what Slack would show, from sample data ----- */
    preview(kind: "dm" | "reminder" | "escalation" | "digest" | "event" | "new-request", o: { track?: string } = {}): { text: string; blocks: unknown[] } | Promise<{ text: string; blocks: unknown[] }> {
        const data = sampleData(o.track === "invite" ? "invite" : "senior-living"), age = "2 h"
        const btn = (text: string, id: string, style?: string) => ({ type: "button", text: { type: "plain_text", text }, action_id: id, value: JSON.stringify({ lead: "sample" }), ...(style ? { style } : {}) })
        switch (kind) {
            case "new-request": return buildMessage(this.t.s.templates.find((x) => x.id === (data.track === "senior-living" ? "senior-default" : "invite-default")) ?? this.t.s.templates[0]!, data)
            case "dm": return buildMessage(this.t.dmTemplate(), data)
            case "reminder": return { text: `Still unclaimed: ${data.title}`, blocks: [{ type: "section", text: { type: "mrkdwn", text: `⏰ *Still unclaimed after ${age}*: ${data.title}` } }, { type: "actions", elements: [btn("Claim", "tower_claim", "primary"), btn("Snooze", "tower_snooze"), btn("Ack", "tower_ack")] }] }
            case "escalation": return { text: `Escalation: ${data.title} unclaimed for 1 day`, blocks: [{ type: "section", text: { type: "mrkdwn", text: `🚨 *Escalation* · ⏰ *Still unclaimed after 1 day*: ${data.title}` } }, { type: "actions", elements: [btn("Claim", "tower_claim", "primary")] }] }
            case "event": return { text: `Lead owner changed: ${data.title}`, blocks: [{ type: "header", text: { type: "plain_text", text: "Lead owner changed" } }, { type: "section", text: { type: "mrkdwn", text: data.title } }, { type: "section", fields: [{ type: "mrkdwn", text: "*owner id*\nWill Olson → Jae Park" }] }, { type: "context", elements: [{ type: "mrkdwn", text: "Pipedrive · via polling" }] }] }
            case "digest": return this.t.automation.digestRun({ preview: true }).then((r) => ({ text: r.text, blocks: r.blocks }))
        }
        throw new Error(`Unknown preview kind "${kind}"`)
    }
    /** "Send to me": deliver a preview to the person asking (their Slack id, else their email, else the default owner). */
    async testSend(kind: Parameters<ConfigService["preview"]>[0], who: { slackId?: string; email?: string }) {
        const A = this.t.automation, m = await this.preview(kind)
        let to = who.slackId ?? (who.email ? (await A.resolveTarget(who.email)).slackId : undefined)
        if (!to) { const def = A.defaultOwner().id; to = def != null ? await A.slackIdFor(def) : undefined }
        if (!to) throw new Error("Could not work out which Slack user is you. Match your Pipedrive user to Slack in Automation → People, or sign in.")
        return A.sendTest(to, `[Test] ${m.text}`, [{ type: "context", elements: [{ type: "mrkdwn", text: "_Test message from the control tower — nothing was sent to anyone else._" }] }, ...m.blocks], `Test · ${kind}`)
    }
}
