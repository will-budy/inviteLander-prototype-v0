/* Request lifecycle: requested -> claimed -> contacted -> invited -> activated | declined | no-response.
   Source of truth is the local `lifecycle` table plus the lead timeline; every change is mirrored to the Pipedrive lead as a
   note (retryable job). Requesters see a plain-language status page by an unguessable token; texts go through the Messenger. */
import { randomBytes } from "node:crypto"
import { getQuestionSet } from "../../shared/forms.ts"
import type { InviteRequest } from "../types.ts"
import type { Tower } from "./service.ts"
import { MessengerError } from "../messenger.ts"
import { PermanentError, RetryableError } from "../outbox.ts"

export const STATES = ["requested", "claimed", "contacted", "invited", "activated", "declined", "no-response"] as const
export type State = (typeof STATES)[number]
export const isState = (x: unknown): x is State => (STATES as readonly string[]).includes(x as string)
const RANK: Record<State, number> = { requested: 0, claimed: 1, contacted: 2, invited: 3, activated: 4, declined: 4, "no-response": 4 }
/** Forward moves are always fine; `activated` is final; declined / no-response can be reopened. */
export function canMove(from: State, to: State): { ok: true } | { ok: false; why: string } {
    if (from === to) return { ok: false, why: `already ${to}` }
    if (from === "activated") return { ok: false, why: "activated is final" }
    if ((from === "declined" || from === "no-response") ) return to === "requested" ? { ok: false, why: "cannot go back to requested" } : { ok: true }
    if (RANK[to] > RANK[from]) return { ok: true }
    return { ok: false, why: `cannot move back from ${from} to ${to}` }
}
export const PUBLIC_LABEL: Record<State, { title: string; detail: string }> = {
    requested: { title: "We have your request", detail: "A person on our team will look at it soon." },
    claimed: { title: "Someone on our team is on it", detail: "Your request has been picked up." },
    contacted: { title: "We have reached out", detail: "Check your phone and email for a message from us." },
    invited: { title: "Your invite is on its way", detail: "We have sent you what you need to get started." },
    activated: { title: "You are in", detail: "Welcome aboard." },
    declined: { title: "We cannot offer an invite right now", detail: "Thank you for your interest. We will keep your request in mind." },
    "no-response": { title: "We tried to reach you", detail: "Reply to our message when you can and we will pick this back up." },
}
export type LifecycleSettings = { confirmation: { enabled: boolean; text: string }; invite: { text: string; link: string }; noResponseDays: number }
export const defaultLifecycle = (): LifecycleSettings => ({
    confirmation: { enabled: false, text: "Hi {{name}}, thanks for requesting an invite to Budy. We got it. Follow along here: {{statusUrl}}" },
    invite: { text: "Hi {{name}}, your Budy invite is ready: {{link}}", link: "" },
    noResponseDays: 14,
})
export type Row = { req_id: string; lead_id: string | null; req_key: string; state: State; token: string; created_at: string; updated_at: string; invited_at: string | null }
const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in v ? v[k]! : m))

export class Lifecycle {
    constructor(private t: Tower) {}
    private get db() { return this.t.db }
    private get cfg(): LifecycleSettings { return this.t.s.auto!.lifecycle }
    byToken(token: string) { return this.db.get<Row>("SELECT * FROM lifecycle WHERE token = ?", token) }
    byLead(leadId: string) { return this.db.get<Row>("SELECT * FROM lifecycle WHERE lead_id = ? OR req_id = ?", leadId, leadId) }
    list() { return this.db.all<Row>("SELECT * FROM lifecycle") }
    /** Create the row on first sight of a request; attach the Pipedrive lead id once it exists (and re-key early timeline events to it). */
    ensure(r: InviteRequest): Row {
        let row = this.db.get<Row>("SELECT * FROM lifecycle WHERE req_id = ?", r.id)
        const at = new Date(this.t.now()).toISOString()
        if (!row) {
            const token = randomBytes(15).toString("base64url")
            this.db.run("INSERT INTO lifecycle (req_id, lead_id, req_key, state, token, created_at, updated_at) VALUES (?, ?, ?, 'requested', ?, ?, ?)", r.id, r.crm?.id ?? null, r.key, token, at, at)
            row = this.db.get<Row>("SELECT * FROM lifecycle WHERE req_id = ?", r.id)!
            this.t.logEvent(r.crm?.id ?? r.id, "lifecycle.requested", { data: { track: getQuestionSet(r.source.questionSet)?.track } })
        }
        if (r.crm?.id && row.lead_id !== r.crm.id) {
            this.db.run("UPDATE lifecycle SET lead_id = ? WHERE req_id = ?", r.crm.id, r.id); this.db.run("UPDATE lead_events SET lead_id = ? WHERE lead_id = ?", r.crm.id, r.id)
            row = { ...row, lead_id: r.crm.id }
        }
        return row
    }
    transition(leadId: string, to: State, o: { actor?: string; note?: string } = {}): Row {
        const row = this.byLead(leadId); if (!row) throw new Error("No lifecycle record for that lead")
        const m = canMove(row.state, to); if (!m.ok) throw new Error(m.why)
        const at = new Date(this.t.now()).toISOString()
        this.db.run("UPDATE lifecycle SET state = ?, updated_at = ?, invited_at = CASE WHEN ? = 'invited' THEN ? ELSE invited_at END WHERE req_id = ?", to, at, to, at, row.req_id)
        const lid = row.lead_id ?? row.req_id
        this.t.logEvent(lid, `lifecycle.${to}`, { actor: o.actor, data: { from: row.state, note: o.note } })
        if (row.lead_id) this.t.queue.enqueue("pd.note", `lcnote:${row.req_id}:${to}:${at}`, { leadId: row.lead_id, text: `Status: ${row.state} → ${to}${o.actor ? ` (by ${o.actor})` : ""}${o.note ? ` — ${o.note}` : ""}` })
        return { ...row, state: to, updated_at: at }
    }
    /** Move only if the move is legal; used by automatic triggers (Slack claim, assign) where "already past that" is normal. */
    advance(leadId: string, to: State, o: { actor?: string; note?: string } = {}) { try { return this.transition(leadId, to, o) } catch { return undefined } }
    publicStatus(token: string) {
        if (!/^[A-Za-z0-9_-]{10,40}$/.test(token)) return undefined
        const row = this.byToken(token); if (!row) return undefined
        return { state: row.state, ...PUBLIC_LABEL[row.state], createdAt: row.created_at, updatedAt: row.updated_at }
    }
    /** Contacted/invited with no outcome after N days becomes no-response. */
    sweep() {
        const days = this.cfg.noResponseDays; if (!days) return 0
        const cutoff = new Date(this.t.now() - days * 86_400_000).toISOString(); let n = 0
        for (const row of this.db.all<Row>("SELECT * FROM lifecycle WHERE state IN ('contacted','invited') AND updated_at < ?", cutoff)) { this.transition(row.lead_id ?? row.req_id, "no-response", { actor: "system", note: `no outcome after ${days} days` }); n++ }
        return n
    }

    /* ---------- outbound messages ---------- */
    private statusUrl(row: Row) { return `${(this.t.publicUrl ?? "").replace(/\/$/, "")}/status/${row.token}` }
    private vars(r: InviteRequest, row: Row): Record<string, string> {
        const a = r.answers as Record<string, unknown>, full = String(r.name ?? a.fullName ?? [a.firstName, a.lastName].filter(Boolean).join(" ") ?? "")
        return { name: full.trim().split(/\s+/)[0] || "there", statusUrl: this.statusUrl(row), link: this.cfg.invite.link }
    }
    /** Queue a text (durable, retried) and try it once now. */
    async queueMessage(r: InviteRequest, row: Row, kind: "invite" | "confirm", body: string) {
        if (!this.t.messenger) throw new Error("Texting is not configured (set MESSENGER=twilio, or fake in development)")
        const to = r.phone; if (!to) throw new Error("This request has no phone number to text")
        const id = crypto.randomUUID(), at = new Date(this.t.now()).toISOString(), lead = row.lead_id ?? row.req_id
        this.db.run("INSERT INTO messages (id, lead_id, direction, kind, to_addr, status, at, json) VALUES (?, ?, 'out', ?, ?, 'queued', ?, ?)", id, lead, kind, to, at, JSON.stringify({ body, attempts: 0 }))
        const { job } = this.t.queue.enqueue("msg.send", `msg:${id}`, { id })
        if (this.t.runtime) await this.t.runtime.worker.runJob(job.id)
        return this.message(id)!
    }
    message(id: string) { const m = this.db.get<{ id: string; lead_id: string; kind: string; to_addr: string; provider_id: string | null; status: string; at: string; json: string }>("SELECT * FROM messages WHERE id = ?", id); return m ? { ...m, ...JSON.parse(m.json) as { body: string; attempts: number; error?: string } } : undefined }
    messagesFor(leadId: string) { return this.db.all<{ id: string }>("SELECT id FROM messages WHERE lead_id = ? ORDER BY at DESC", leadId).map((m) => this.message(m.id)!) }
    /** The job handler body. Throws Retryable/Permanent so the outbox schedules or dead-letters it. */
    async deliver(id: string) {
        const m = this.message(id); if (!m || m.status === "sent" || m.status === "delivered") return
        const messenger = this.t.messenger!, cb = this.t.publicUrl ? `${this.t.publicUrl.replace(/\/$/, "")}/api/messaging/twilio/status` : undefined
        const patch = (status: string, extra: Record<string, unknown> = {}, provider?: string) => this.db.run("UPDATE messages SET status = ?, provider_id = COALESCE(?, provider_id), json = ? WHERE id = ?", status, provider ?? null, JSON.stringify({ body: m.body, attempts: m.attempts + 1, ...extra }), id)
        try {
            const s = await messenger.send(m.to_addr, m.body, { statusCallback: cb }); patch("sent", {}, s.providerId)
            this.t.logEvent(m.lead_id, `message.sent`, { data: { kind: m.kind, id } })
        } catch (e) {
            const me = e as MessengerError, perm = e instanceof MessengerError && me.status >= 400 && me.status < 500 && me.status !== 429
            patch(perm ? "failed" : "queued", { error: (e as Error).message })
            if (perm) { this.t.logEvent(m.lead_id, "message.failed", { data: { kind: m.kind, id, error: (e as Error).message } }); throw new PermanentError((e as Error).message) }
            throw new RetryableError((e as Error).message)
        }
    }
    async sendInvite(leadId: string, o: { actor?: string; text?: string } = {}) {
        const row = this.byLead(leadId); if (!row) throw new Error("No lifecycle record for that lead")
        const r = await this.t.requestByKey(row.req_key); if (!r) throw new Error("Original request not found (it may have been erased)")
        const body = fill(o.text?.trim() || this.cfg.invite.text, this.vars(r, row))
        if (/\{\{|\}\}/.test(body) || !body.trim()) throw new Error("Message is empty or has an unfilled placeholder")
        if (!this.cfg.invite.link && /\{\{link\}\}/.test(o.text ?? this.cfg.invite.text)) throw new Error("Set the invite link in lifecycle settings first")
        const msg = await this.queueMessage(r, row, "invite", body)
        this.advance(leadId, "invited", { actor: o.actor, note: "invite text queued" })
        return msg
    }
    /** Optional "we got your request" text; opt-in setting, only for verified phones, once per request. */
    async confirm(r: InviteRequest) {
        if (!this.cfg.confirmation.enabled || !this.t.messenger || !r.phone || !r.verified) return undefined
        const row = this.ensure(r); const lead = row.lead_id ?? row.req_id
        if (this.db.get("SELECT 1 AS x FROM messages WHERE kind = 'confirm' AND (lead_id = ? OR lead_id = ?)", lead, row.req_id)) return undefined
        return this.queueMessage(r, row, "confirm", fill(this.cfg.confirmation.text, this.vars(r, row)))
    }
    /** Delivery receipt from the provider (already signature-checked). */
    receipt(providerId: string, status: string, errorCode?: string) {
        const m = this.db.get<{ id: string; lead_id: string; json: string; status: string }>("SELECT id, lead_id, json, status FROM messages WHERE provider_id = ?", providerId); if (!m) return false
        const rank = ["queued", "sent", "delivered", "undelivered", "failed"], cur = m.status, next = status === "accepted" || status === "sending" ? "sent" : status
        if (rank.indexOf(next) < 0 || (rank.indexOf(next) < rank.indexOf(cur) && !["undelivered", "failed"].includes(next))) return true   // out-of-order receipt: keep the later state
        this.db.run("UPDATE messages SET status = ?, json = ? WHERE id = ?", next, JSON.stringify({ ...JSON.parse(m.json), ...(errorCode ? { error: `code ${errorCode}` } : {}) }), m.id)
        this.t.logEvent(m.lead_id, `message.${next}`, { data: { id: m.id, errorCode } })
        return true
    }
}
