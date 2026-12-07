/* Ownership rules: who a NEW lead is assigned to in Pipedrive. First matching enabled rule wins; its target is a person,
   a round-robin pool or the least-loaded person in a pool. People on the away list are skipped (a rule whose only target
   is away falls through to the next rule). When no rule matches the fallback applies (default owner / pool).
   "Unclaimed" elsewhere means: nobody claimed it AND the owner is still whoever this engine assigned at creation. */
import type { PdUser } from "./pipedrive.ts"

export type Cond = { field: string; op: "is" | "not" | "in" | "contains"; value: string | string[] }
export type Assign = { kind: "user"; userId: number } | { kind: "round-robin"; pool: number[] } | { kind: "least-loaded"; pool: number[] }
export type OwnRule = { id: string; name: string; enabled: boolean; when: { tracks?: string[]; verified?: boolean; answers?: Cond[] }; assign: Assign }
export type OwnershipState = {
    rules: OwnRule[]
    fallback: "default" | "round-robin" | "least-loaded"; pool: number[]
    away: number[]
    /** last person picked per rule (round-robin position survives changes to the pool or away list) */
    last: Record<string, number>
    /** owner at creation, per lead id: the baseline for "still unclaimed" */
    assigned: Record<string, number>
}
export const defaultOwnership = (): OwnershipState => ({ rules: [], fallback: "default", pool: [], away: [], last: {}, assigned: {} })
export type LeadFacts = { track: string; verified: boolean; answers: Record<string, unknown> }
export type Pick = { ownerId?: number; ruleId?: string; steps: string[] }

const words = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(words) : v == null ? [] : [String(v).trim().toLowerCase()]).filter(Boolean)
export function condMatches(c: Cond, answers: Record<string, unknown>): boolean {
    const have = words(answers[c.field]), want = words(c.value)
    switch (c.op) {
        case "is": case "in": return want.some((w) => have.includes(w))
        case "not": return !want.some((w) => have.includes(w))
        case "contains": return want.some((w) => have.some((h) => h.includes(w)))
    }
}
export function ruleMatches(r: OwnRule, f: LeadFacts): string | null {
    if (r.when.tracks?.length && !r.when.tracks.includes(f.track)) return `track is ${f.track}, rule wants ${r.when.tracks.join("/")}`
    if (r.when.verified !== undefined && r.when.verified !== f.verified) return `rule wants ${r.when.verified ? "verified" : "unverified"}`
    for (const c of r.when.answers ?? []) if (!condMatches(c, f.answers)) return `${c.field} ${c.op} ${[c.value].flat().join("/")} is not true`
    return null
}

export class Ownership {
    private loadCache?: { at: number; loads: Record<number, number> }
    constructor(private o: { state: () => OwnershipState; users: () => PdUser[]; defaultId: () => number | undefined; loads: () => Promise<Record<number, number>>; now: () => number; save: () => void }) {}
    private get s() { return this.o.state() }
    private nameOf = (id: number) => this.o.users().find((u) => u.id === id)?.name ?? `user ${id}`
    private eligible(pool: number[]): number[] {
        const users = this.o.users(), away = new Set(this.s.away)
        return [...new Set(pool)].filter((id) => !away.has(id) && (!users.length || users.find((u) => u.id === id)?.active !== false))
    }
    private async loads(): Promise<Record<number, number>> {
        const c = this.loadCache; if (c && this.o.now() - c.at < 30_000) return c.loads
        const loads = await this.o.loads(); this.loadCache = { at: this.o.now(), loads: { ...loads } }; return this.loadCache.loads
    }
    /** Choose from a pool. Round-robin continues after the last pick; least-loaded breaks ties the same way. */
    private async choose(kind: "round-robin" | "least-loaded", key: string, pool: number[], steps: string[], dry: boolean): Promise<number | undefined> {
        const cands = this.eligible(pool); const skipped = pool.filter((p) => !cands.includes(p))
        if (skipped.length) steps.push(`skipped ${skipped.map(this.nameOf).join(", ")} (away or inactive)`)
        if (!cands.length) { steps.push("nobody in the pool is available"); return undefined }
        const order = [...pool], lastIdx = order.indexOf(this.s.last[key] ?? -1)
        const after = [...order.slice(lastIdx + 1), ...order.slice(0, lastIdx + 1)].filter((id) => cands.includes(id))   // candidates starting just after the last pick
        let pick = after[0]!
        if (kind === "least-loaded") {
            let loads: Record<number, number> = {}
            try { loads = await this.loads() } catch { steps.push("could not read current load; used round-robin instead") }
            pick = after.reduce((best, id) => ((loads[id] ?? 0) < (loads[best] ?? 0) ? id : best), after[0]!)
            steps.push(`open leads: ${after.map((id) => `${this.nameOf(id)} ${loads[id] ?? 0}`).join(", ")}`)
        }
        if (!dry) { this.s.last[key] = pick; if (kind === "least-loaded" && this.loadCache) this.loadCache.loads[pick] = (this.loadCache.loads[pick] ?? 0) + 1 }
        steps.push(`${kind} picked ${this.nameOf(pick)}`)
        return pick
    }
    /** Pure decision plus explanation. `dry` leaves round-robin positions untouched. */
    async pick(f: LeadFacts, o: { dry?: boolean } = {}): Promise<Pick> {
        const steps: string[] = [], dry = !!o.dry
        for (const r of this.s.rules) {
            if (!r.enabled) continue
            const why = ruleMatches(r, f)
            if (why) { steps.push(`rule "${r.name}": no (${why})`); continue }
            steps.push(`rule "${r.name}": matches`)
            let id: number | undefined
            if (r.assign.kind === "user") {
                const [ok] = this.eligible([r.assign.userId]); if (ok === undefined) { steps.push(`${this.nameOf(r.assign.userId)} is away or inactive; trying the next rule`); continue }
                id = ok; steps.push(`assign to ${this.nameOf(ok)}`)
            } else id = await this.choose(r.assign.kind, r.id, r.assign.pool, steps, dry)
            if (id !== undefined) { if (!dry) this.o.save(); return { ownerId: id, ruleId: r.id, steps } }
            steps.push("falling through to the next rule")
        }
        if (this.s.fallback !== "default" && this.s.pool.length) {
            const id = await this.choose(this.s.fallback, "_fallback", this.s.pool, steps, dry)
            if (id !== undefined) { if (!dry) this.o.save(); return { ownerId: id, steps } }
        }
        const def = this.o.defaultId(); steps.push(def != null ? `no rule applied: default owner ${this.nameOf(def)}` : "no rule applied and no default owner is known")
        return { ownerId: undefined, steps }   // undefined = leave to the mapping's default owner
    }
    explain(f: LeadFacts) { return this.pick(f, { dry: true }) }
    /** Remember who got the lead at creation: the baseline for "still unclaimed". */
    record(leadId: string, ownerId: number) { this.s.assigned[leadId] = ownerId; this.o.save() }
    baseline(leadId: string): number | undefined { return this.s.assigned[leadId] ?? this.o.defaultId() }
    prune(live: Set<string>) { for (const k of Object.keys(this.s.assigned)) if (!live.has(k)) delete this.s.assigned[k] }
}
