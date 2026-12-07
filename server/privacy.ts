/* Privacy: erase one person everywhere we put them, and purge old data on a schedule.
   Erase covers: Slack messages we posted about the lead (chat.delete), the Pipedrive lead and person, our local copy
   (request, deliveries, timeline, messages, lifecycle). A dry run lists exactly what would go. The audit entry stores a hash of
   the address, never the address. Retention only trims OUR copies; Pipedrive stays the system of record. */
import { createHash } from "node:crypto"
import { getQuestionSet } from "../shared/forms.ts"
import type { InviteRequest, Store } from "./types.ts"
import type { Tower } from "./tower/service.ts"
import { runAction } from "./tower/pipedrive.ts"

export type Query = { email?: string; phone?: string }
export type Plan = { requests: { key: string; id: string; crmId?: string }[]; leadIds: string[]; personIds: string[]; slack: { channel: string; ts: string }[]; deliveries: number; events: number; messages: number; warnings: string[] }
const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "").slice(-10)
const em = (s: unknown) => String(s ?? "").trim().toLowerCase()
export const hashOf = (q: Query) => createHash("sha256").update(em(q.email) + "|" + digits(q.phone)).digest("hex").slice(0, 12)

export class Privacy {
    constructor(private t: Tower, private store: Store) {}
    private matches(r: InviteRequest, q: Query) {
        const a = r.answers as Record<string, unknown>, e = em(q.email), p = digits(q.phone)
        return (!!e && [r.email, a.email, a.workEmail, r.key.startsWith("email:") ? r.key.slice(6) : ""].some((x) => em(x) === e)) || (!!p && [r.phone, a.phone, r.key].some((x) => digits(x) === p))
    }
    async plan(q: Query): Promise<Plan> {
        if (!em(q.email) && digits(q.phone).length < 7) throw new Error("Give an email address or a phone number")
        const reqs = (await this.store.list()).filter((r) => this.matches(r, q)), leads = new Set<string>(), persons = new Set<string>()
        for (const r of reqs) { if (r.crm?.id) leads.add(r.crm.id); if (r.crm?.personId) persons.add(r.crm.personId) }
        const warnings: string[] = []
        if (this.t.pd) try {   // leads that exist only in Pipedrive (older, or created there) with the same contact details
            const { rows } = await this.t.requests(true)
            for (const row of rows) if ((em(q.email) && em(row.person.email) === em(q.email)) || (digits(q.phone) && digits(row.person.phone) === digits(q.phone))) { leads.add(row.id); if (row.person.id) persons.add(String(row.person.id)) }
        } catch (e) { warnings.push(`could not search Pipedrive for other copies: ${(e as Error).message}`) }
        const dl = this.t.s.deliveries.filter((d) => d.leadId && leads.has(d.leadId))
        const marks = [...leads].map(() => "?").join(",") || "''"
        const events = this.t.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM lead_events WHERE lead_id IN (${marks})`, ...leads)?.n ?? 0
        const messages = this.t.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM messages WHERE lead_id IN (${marks}) ${digits(q.phone) ? "OR substr(replace(to_addr,'+',''), -10) = ?" : ""}`, ...leads, ...(digits(q.phone) ? [digits(q.phone)] : []))?.n ?? 0
        return { requests: reqs.map((r) => ({ key: r.key, id: r.id, crmId: r.crm?.id })), leadIds: [...leads], personIds: [...persons], slack: dl.filter((d) => d.kind === "message" && d.status === "sent" && d.ts).map((d) => ({ channel: d.channel, ts: d.ts! })), deliveries: dl.length, events, messages, warnings }
    }
    async erase(q: Query, o: { dryRun?: boolean; actor?: string } = {}) {
        const plan = await this.plan(q)
        if (o.dryRun !== false) return { dryRun: true as const, plan }
        const errors: string[] = [...plan.warnings], done = { slack: 0, leads: 0, persons: 0, requests: 0, deliveries: 0, events: 0, messages: 0 }
        const leads = new Set(plan.leadIds)
        for (const m of plan.slack) { try { await this.t.slack!.delete(m.channel, m.ts); done.slack++ } catch (e) { const c = (e as { code?: string }).code; if (c === "message_not_found") done.slack++; else errors.push(`slack ${m.channel}: ${c ?? (e as Error).message}`) } }
        if (this.t.pd) {
            for (const id of plan.leadIds) { try { await runAction(this.t.pd, "delete", id); done.leads++ } catch (e) { if ((e as { status?: number }).status === 404) done.leads++; else errors.push(`pipedrive lead ${id}: ${(e as Error).message}`) } }
            for (const id of plan.personIds) { try { await this.t.pd.call("DELETE", `/api/v2/persons/${id}`); done.persons++ } catch (e) { if ((e as { status?: number }).status === 404) done.persons++; else errors.push(`pipedrive person ${id}: ${(e as Error).message}`) } }
        } else if (plan.leadIds.length || plan.personIds.length) errors.push("Pipedrive is not connected: its copies were NOT deleted")
        // Local copies go even if a remote step failed, so a retry (the dry run is repeatable) only has the remote leftovers to do.
        for (const r of plan.requests) { await this.store.delete?.(r.key); done.requests++ }
        this.t.scrub(leads, q); done.deliveries = plan.deliveries; done.events = plan.events; done.messages = plan.messages
        this.t.db.run("INSERT INTO audit_log (at, actor, action, target, status, detail) VALUES (?, ?, 'privacy.erase', ?, ?, ?)", new Date(this.t.now()).toISOString(), o.actor ?? "system", "pii:" + hashOf(q), errors.length ? 207 : 200, JSON.stringify({ done, errors }))
        return { dryRun: false as const, plan, done, errors, complete: errors.length === 0 }
    }

    /** Trim our own copies older than `days`. */
    async purge(days: number, o: { dryRun?: boolean } = {}) {
        const cutoff = new Date(this.t.now() - days * 86_400_000).toISOString()
        const old = (await this.store.list()).filter((r) => r.updatedAt < cutoff)
        const counts = { requests: old.length, deliveries: this.t.s.deliveries.filter((d) => d.at < cutoff).length, events: this.t.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM lead_events WHERE at < ?", cutoff)?.n ?? 0, messages: this.t.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM messages WHERE at < ?", cutoff)?.n ?? 0, funnel: this.t.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM funnel_events WHERE at < ?", cutoff)?.n ?? 0 }
        if (o.dryRun) return { dryRun: true, cutoff, counts }
        for (const r of old) await this.store.delete?.(r.key)
        const leadIds = new Set(old.map((r) => r.crm?.id).filter(Boolean) as string[])
        this.t.s.deliveries = this.t.s.deliveries.filter((d) => d.at >= cutoff); this.t.db.run("DELETE FROM deliveries WHERE at < ?", cutoff)
        this.t.db.run("DELETE FROM lead_events WHERE at < ?", cutoff); this.t.db.run("DELETE FROM messages WHERE at < ?", cutoff); this.t.db.run("DELETE FROM funnel_events WHERE at < ?", cutoff)
        this.t.dropLifecycle(leadIds); this.t.save()
        return { dryRun: false, cutoff, counts }
    }
    /** Called by the scheduler; runs at most once a day and only when a retention period is set. */
    async tick() {
        const days = this.t.s.auto?.privacy?.retentionDays ?? 0; if (!days) return
        const last = this.t.db.kvGet<number>("privacy.lastPurge") ?? 0; if (this.t.now() - last < 86_400_000) return
        this.t.db.kvSet("privacy.lastPurge", this.t.now()); await this.purge(days)
    }
}
