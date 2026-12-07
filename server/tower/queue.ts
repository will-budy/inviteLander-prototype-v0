/* Work queue, lead detail and outcomes: read models over Pipedrive rows, the lifecycle table and the lead timeline. */
import { businessMinutes, dueAt } from "./automation.ts"
import { explainError } from "./explain.ts"
import { canMove, STATES, type State } from "./lifecycle.ts"
import type { Tower } from "./service.ts"
import type { RequestRow } from "./pipedrive.ts"

export type View = "mine" | "unclaimed" | "aging" | "all"
export type QueueQuery = { view?: View; track?: string; owner?: number; state?: string; q?: string; sort?: "oldest" | "newest"; me?: number }
const ms = (s: string) => Date.parse(s.includes("T") ? s : s.replace(" ", "T") + "Z") || 0

export type QueueRow = {
    id: string; title: string; track: string; unverified: boolean; owner: { id: number | null; name: string }; state: State; claimed: boolean; claimedBy?: string
    createdAt: string; ageMin: number; sla: { status: "ok" | "due-soon" | "overdue" | "met" | "off"; dueAt?: string; targetMin?: number }
    person: { name: string; email: string; phone: string }; url: string; lastEvent?: { kind: string; at: string }
}

export async function queueRows(t: Tower, o: { archived?: boolean } = {}): Promise<QueueRow[]> {
    const { rows } = await t.requests(!!o.archived), a = t.s.auto!, r = a.reminders, now = t.now()
    const lc = new Map(t.lifecycle.list().map((x) => [x.lead_id ?? x.req_id, x])), last = new Map(t.db.all<{ lead_id: string; kind: string; at: string }>("SELECT lead_id, kind, at FROM lead_events WHERE id IN (SELECT MAX(id) FROM lead_events GROUP BY lead_id)").map((x) => [x.lead_id, x]))
    const target = r.steps[0]?.afterMin
    return rows.map((x: RequestRow): QueueRow => {
        const created = ms(x.createdAt), why = t.automation.isClaimed(x.id, { owner_id: x.ownerId, is_archived: x.archived }), claimed = why === "claimed"
        const ageMin = Math.max(0, Math.round((now - created) / 60_000))
        let sla: QueueRow["sla"] = { status: "off" }
        if (target) {
            const due = dueAt(created, target, r.hours, r.businessOnly)
            sla = claimed ? { status: "met", dueAt: new Date(due).toISOString(), targetMin: target } : { status: now > due ? "overdue" : due - now < 0.25 * (due - created) ? "due-soon" : "ok", dueAt: new Date(due).toISOString(), targetMin: target }
        }
        const l = lc.get(x.id), claim = a.claims[x.id]
        return { id: x.id, title: x.title, track: x.track, unverified: x.unverified, owner: { id: x.ownerId, name: x.ownerName }, state: (l?.state as State) ?? (claimed ? "claimed" : "requested"), claimed, claimedBy: claim?.by, createdAt: new Date(created).toISOString(), ageMin, sla, person: x.person, url: x.url, lastEvent: last.get(x.id) && { kind: last.get(x.id)!.kind, at: last.get(x.id)!.at } }
    })
}
export async function buildQueue(t: Tower, q: QueueQuery) {
    const all = await queueRows(t, { archived: false })
    const open = all.filter((r) => !["activated", "declined"].includes(r.state))
    const counts = { mine: open.filter((r) => q.me != null && r.owner.id === q.me).length, unclaimed: open.filter((r) => !r.claimed).length, aging: open.filter((r) => !r.claimed && r.sla.status === "overdue").length, all: all.length }
    let rows = (q.view === "all" ? all : open).filter((r) => (q.view === "mine" ? q.me != null && r.owner.id === q.me : q.view === "unclaimed" ? !r.claimed : q.view === "aging" ? !r.claimed && r.sla.status === "overdue" : true))
    if (q.track) rows = rows.filter((r) => r.track === q.track)
    if (q.owner != null) rows = rows.filter((r) => r.owner.id === q.owner)
    if (q.state) rows = rows.filter((r) => r.state === q.state)
    if (q.q?.trim()) { const n = q.q.trim().toLowerCase(); rows = rows.filter((r) => [r.title, r.person.name, r.person.email, r.person.phone, r.owner.name].some((v) => v?.toLowerCase().includes(n))) }
    const oldest = (q.sort ?? (q.view === "unclaimed" || q.view === "aging" ? "oldest" : "newest")) === "oldest"
    rows = [...rows].sort((a, b) => (oldest ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)))
    return { rows: rows.slice(0, 500), total: rows.length, counts, view: q.view ?? "unclaimed", states: STATES }
}

export async function leadDetail(t: Tower, id: string) {
    const { rows } = await t.requests(true), row = rows.find((r) => r.id === id); if (!row) throw Object.assign(new Error("Lead not found"), { status: 404 })
    const q = (await queueRows(t, { archived: true })).find((r) => r.id === id)
    const lc = t.lifecycle.byLead(id)
    const events = t.db.all<{ id: number; at: string; kind: string; actor: string | null; data: string | null }>("SELECT * FROM lead_events WHERE lead_id = ? ORDER BY id", id).map((e) => ({ id: e.id, at: e.at, kind: e.kind, actor: e.actor ?? undefined, data: e.data ? JSON.parse(e.data) : undefined }))
    const deliveries = t.s.deliveries.filter((d) => d.leadId === id).map(({ data, blocks, ...d }) => ({ ...d, explain: d.status !== "sent" ? explainError(d.error) : undefined }))
    const messages = lc ? t.lifecycle.messagesFor(lc.lead_id ?? lc.req_id).map((m) => ({ id: m.id, kind: m.kind, status: m.status, at: m.at, to: m.to_addr.replace(/\d(?=\d{2})/g, "•"), error: m.error, explain: m.status === "failed" ? explainError(m.error) : undefined })) : []
    return { lead: row, queue: q, lifecycle: lc && { state: lc.state, token: lc.token, canMoveTo: STATES.filter((s) => canMove(lc.state, s).ok) }, events, deliveries, messages }
}

/* ---------- outcomes ---------- */
const pct = (xs: number[], p: number) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]! }
const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10)
export async function outcomes(t: Tower, days = 30) {
    const now = t.now(), start = now - days * 86_400_000, startIso = new Date(start).toISOString()
    const lifecycle = t.lifecycle.list().filter((l) => l.created_at >= startIso), byLead = new Map(lifecycle.map((l) => [l.lead_id ?? l.req_id, l]))
    const events = t.db.all<{ lead_id: string; at: string; kind: string; actor: string | null; data: string | null }>("SELECT lead_id, at, kind, actor, data FROM lead_events WHERE at >= ? OR lead_id IN (SELECT COALESCE(lead_id, req_id) FROM lifecycle WHERE created_at >= ?)", startIso, startIso)
    const firstOf = (kinds: string[]) => { const m = new Map<string, string>(); for (const e of events) if (kinds.includes(e.kind) && byLead.has(e.lead_id) && (!m.has(e.lead_id) || e.at < m.get(e.lead_id)!)) m.set(e.lead_id, e.at); return m }
    const claimedAt = firstOf(["lifecycle.claimed", "claimed"])
    const ttc: { lead: string; min: number; at: string }[] = []
    for (const [lead, at] of claimedAt) { const l = byLead.get(lead)!; ttc.push({ lead, min: Math.max(0, Math.round((Date.parse(at) - Date.parse(l.created_at)) / 60_000)), at }) }
    const mins = ttc.map((x) => x.min)
    const series = Array.from({ length: days }, (_, i) => dayKey(start + (i + 1) * 86_400_000)).map((d) => ({ day: d, created: lifecycle.filter((l) => l.created_at.slice(0, 10) === d).length, claimed: ttc.filter((x) => x.at.slice(0, 10) === d).length, medianClaimMin: pct(ttc.filter((x) => x.at.slice(0, 10) === d).map((x) => x.min), 50) }))
    let queue: QueueRow[] = []; try { queue = await queueRows(t) } catch { /* Pipedrive not connected: the lifecycle-based parts still work */ }
    const open = queue.filter((r) => !r.claimed && !["activated", "declined"].includes(r.state))
    const edges = [[0, 60, "< 1 h"], [60, 240, "1–4 h"], [240, 1440, "4–24 h"], [1440, 4320, "1–3 days"], [4320, Infinity, "> 3 days"]] as const
    const backlog = edges.map(([lo, hi, label]) => ({ label, count: open.filter((r) => r.ageMin >= lo && r.ageMin < hi).length }))
    const owners = new Map<string, { owner: string; open: number; unclaimed: number }>()
    for (const r of queue.filter((x) => !["activated", "declined"].includes(x.state))) { const k = r.owner.name || "Unassigned", o = owners.get(k) ?? { owner: k, open: 0, unclaimed: 0 }; o.open++; if (!r.claimed) o.unclaimed++; owners.set(k, o) }
    const reminders = events.filter((e) => e.kind === "reminder.sent" && e.at >= startIso).map((e) => (e.data ? JSON.parse(e.data) : {}) as { action?: string })
    const reached = (kind: string) => new Set(events.filter((e) => e.kind === kind && byLead.has(e.lead_id)).map((e) => e.lead_id)).size
    const funnel = [{ step: "requested", n: lifecycle.length }, ...(["claimed", "contacted", "invited", "activated"] as const).map((s) => ({ step: s, n: Math.max(reached(`lifecycle.${s}`), s === "claimed" ? claimedAt.size : 0) }))]
    const lost = { declined: lifecycle.filter((l) => l.state === "declined").length, noResponse: lifecycle.filter((l) => l.state === "no-response").length }
    return { days, since: startIso, totals: { requests: lifecycle.length, claimed: ttc.length, unclaimedOpen: open.length }, timeToClaim: { n: mins.length, medianMin: pct(mins, 50), p90Min: pct(mins, 90) }, series, backlog, owners: [...owners.values()].sort((a, b) => b.open - a.open), escalations: { reminders: reminders.length, escalated: reminders.filter((x) => x.action === "escalate").length }, funnel, lost, form: formFunnel(t, startIso) }
}
const FORM_STEPS = ["view", "start", "phone", "code", "questions", "submit", "done"]
function formFunnel(t: Tower, since: string) {
    const rows = t.db.all<{ step: string; detail: string | null; n: number }>("SELECT step, detail, COUNT(DISTINCT sid) AS n FROM funnel_events WHERE at >= ? GROUP BY step, detail", since)
    const steps = FORM_STEPS.map((s) => ({ step: s, n: rows.filter((r) => r.step === s).reduce((a, r) => a + r.n, 0) }))
    const questions = rows.filter((r) => r.step === "question" && r.detail).map((r) => ({ question: r.detail!, n: r.n })).sort((a, b) => b.n - a.n)
    const errors = rows.filter((r) => r.step === "error").map((r) => ({ error: r.detail ?? "error", n: r.n }))
    return { steps, questions, errors }
}
export { FORM_STEPS, businessMinutes }
