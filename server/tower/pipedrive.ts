/* Control-tower Pipedrive layer: a metered API client, one-time setup (labels + custom fields), reading invite
   requests back out, and per-lead actions. Every call here is checked against the documented API by
   test/tower.test.ts (docs/pipedrive/index/endpoints.json). Not yet run against a live account. */
import { readFileSync } from "node:fs"
import { QUESTION_SETS, describeAnswer, type Field } from "../../shared/forms.ts"

import type { PdOAuth } from "../oauth.ts"
export type PdCreds = { companyDomain: string; apiToken: string; /** set when connected through OAuth: Bearer auth, refreshed automatically */ oauth?: PdOAuth }
export type Meter = { calls: number; tokens: number; dailyLeft?: number; burstLimit?: number; burstRemaining?: number; lastAt?: string; lastError?: string }
export type CallLog = { at: string; method: string; path: string; status: number; tokens: number }

type EndpointRec = { method: string; path: string; tokenCost: number | null; scopes: string[]; summary: string }
const INDEX: EndpointRec[] = JSON.parse(readFileSync(new URL("../../docs/pipedrive/index/endpoints.json", import.meta.url), "utf8")).endpoints
const norm = (p: string) => p.replace(/\/\d+(?=\/|$)/g, "/{id}").replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}(?=\/|$)/g, "/{id}")
export const endpointInfo = (method: string, path: string) => INDEX.find((e) => e.method === method && e.path === norm(path))
export const tokenCost = (method: string, path: string) => endpointInfo(method, path)?.tokenCost ?? 0

export class PipedriveError extends Error {
    constructor(public status: number, public method: string, public path: string, public detail: string) { super(`Pipedrive ${method} ${path} -> ${status}${detail ? ": " + detail : ""}`) }
}

export class PipedriveClient {
    meter: Meter = { calls: 0, tokens: 0 }
    log: CallLog[] = []
    /** Set by the owner for OAuth connections: exchanges the refresh token and persists the new pair. */
    refresher?: (refreshToken: string) => Promise<PdOAuth>
    onTokens?: (o: PdOAuth) => void
    private refreshing?: Promise<void>
    constructor(public creds: PdCreds, private fetchImpl: typeof fetch = fetch) {}
    get base() { return `https://${this.creds.companyDomain}.pipedrive.com` }

    private refreshOnce(): Promise<void> {
        const o = this.creds.oauth; if (!o || !this.refresher) return Promise.reject(new PipedriveError(401, "POST", "/oauth/token", "OAuth token expired and no refresher is configured"))
        return (this.refreshing ??= this.refresher(o.refreshToken).then((n) => { this.creds.oauth = n; this.onTokens?.(n) }).finally(() => { this.refreshing = undefined }))
    }
    /** All requests go through here: API token header, or Bearer with refresh-before-expiry and one retry after a 401. */
    async send(url: string, init: RequestInit): Promise<Response> {
        if (!this.creds.oauth) return this.fetchImpl(url, init)
        if (this.creds.oauth.expiresAt - Date.now() < 60_000) await this.refreshOnce()
        const go = () => { const h = new Headers(init.headers); h.delete("x-api-token"); h.set("Authorization", `Bearer ${this.creds.oauth!.accessToken}`); return this.fetchImpl(url, { ...init, headers: h }) }
        const res = await go()
        if (res.status !== 401) return res
        await this.refreshOnce(); return go()
    }
    /** A fetch that authenticates like this client (used by the lander's CRM adapter). */
    authedFetch = ((u: RequestInfo | URL, init?: RequestInit) => this.send(String(u), init ?? {})) as typeof fetch

    async call<T = any>(method: string, path: string, o: { query?: Record<string, string | number | boolean | undefined>; body?: unknown } = {}): Promise<{ data: T; extra: any }> {
        const q = Object.entries(o.query ?? {}).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&")
        const res = await this.send(this.base + path + (q ? "?" + q : ""), {
            method, headers: { "x-api-token": this.creds.apiToken, "Content-Type": "application/json" }, body: o.body === undefined ? undefined : JSON.stringify(o.body),
        })
        const cost = tokenCost(method, path)
        const m = this.meter
        m.calls++; m.tokens += cost; m.lastAt = new Date().toISOString()
        const n = (h: string) => { const v = res.headers.get(h); return v == null ? undefined : Number(v) }
        m.dailyLeft = n("x-daily-requests-left") ?? m.dailyLeft; m.burstLimit = n("x-ratelimit-limit") ?? m.burstLimit; m.burstRemaining = n("x-ratelimit-remaining") ?? m.burstRemaining
        this.log.unshift({ at: m.lastAt, method, path, status: res.status, tokens: cost }); this.log.length = Math.min(this.log.length, 200)
        const text = await res.text()
        let json: any = {}
        try { json = text ? JSON.parse(text) : {} } catch { /* non-JSON error body */ }
        if (!res.ok || json.success === false) {
            m.lastError = `${method} ${path} ${res.status}`
            throw new PipedriveError(res.status, method, path, String(json.error ?? json.message ?? "").slice(0, 200))
        }
        return { data: json.data as T, extra: json.additional_data }
    }
}

/* ---------- setup: labels + custom fields (Option A: answers live in Pipedrive) ---------- */

export const TRACK_LABELS = { invite: "Budy · Invite", "senior-living": "Budy · Senior Living", unverified: "Budy · Unverified" } as const
export type Mapping = { labelIds: Record<keyof typeof TRACK_LABELS, string>; fieldKeys: Record<string, string>; ownerId?: number; setupAt: string }

export type FieldSpec = { id: string; name: string; type: "varchar" | "text"; label: string }
/** One Pipedrive custom field per distinct form field id. Text types only: they accept the readable answer string,
    so no option ids need syncing. A longtext answer is `text`, everything else `varchar`. */
export function fieldSpecs(): FieldSpec[] {
    const seen = new Map<string, Field>()
    for (const s of QUESTION_SETS) for (const f of s.fields) if (!seen.has(f.id)) seen.set(f.id, f)
    const used = new Set<string>()
    return [...seen.values()].map((f) => {
        let name = `Budy · ${f.label}`.slice(0, 60)
        if (used.has(name.toLowerCase())) name = `${name} (${f.id})`
        used.add(name.toLowerCase())
        return { id: f.id, name, type: f.type === "longtext" ? "text" : "varchar", label: f.label } as FieldSpec
    })
}

export async function runSetup(c: PipedriveClient): Promise<{ mapping: Mapping; created: { labels: string[]; fields: string[] } }> {
    const created = { labels: [] as string[], fields: [] as string[] }
    const labels = (await c.call<{ id: string; name: string }[]>("GET", "/api/v1/leadLabels")).data ?? []
    const labelIds = {} as Mapping["labelIds"]
    const colors = { invite: "blue", "senior-living": "green", unverified: "gray" } as const
    for (const k of Object.keys(TRACK_LABELS) as (keyof typeof TRACK_LABELS)[]) {
        let l = labels.find((x) => x.name === TRACK_LABELS[k])
        if (!l) { l = (await c.call<{ id: string; name: string }>("POST", "/api/v1/leadLabels", { body: { name: TRACK_LABELS[k], color: colors[k] } })).data; created.labels.push(TRACK_LABELS[k]) }
        labelIds[k] = l.id
    }
    const existing: { field_name: string; field_code: string }[] = []
    let cursor: string | undefined
    do {
        const r = await c.call<typeof existing>("GET", "/api/v2/dealFields", { query: { limit: 500, cursor } })
        existing.push(...(r.data ?? [])); cursor = r.extra?.next_cursor ?? undefined
    } while (cursor)
    const fieldKeys: Record<string, string> = {}
    for (const s of fieldSpecs()) {
        let f = existing.find((x) => x.field_name === s.name)
        if (!f) { f = (await c.call<{ field_name: string; field_code: string }>("POST", "/api/v2/dealFields", { body: { field_name: s.name, field_type: s.type } })).data; created.fields.push(s.name) }
        fieldKeys[s.id] = f.field_code
    }
    return { mapping: { labelIds, fieldKeys, setupAt: new Date().toISOString() }, created }
}

/** What createLead should add so answers land in custom fields and the lead is labelled/owned. */
export const leadExtras = (m: Mapping | undefined, track: string, verified: boolean, answers: Record<string, unknown>, setId: string) => {
    if (!m) return {}
    const set = QUESTION_SETS.find((s) => s.id === setId)
    const out: Record<string, unknown> = {}
    for (const f of set?.fields ?? []) { const key = m.fieldKeys[f.id]; const v = describeAnswer(f, answers[f.id] as never); if (key && v && v !== "—") out[key] = v }
    const label_ids = [m.labelIds[track === "senior-living" ? "senior-living" : "invite"], ...(verified ? [] : [m.labelIds.unverified])].filter(Boolean)
    return { ...out, label_ids, ...(m.ownerId ? { owner_id: m.ownerId } : {}) }
}

/* ---------- reading requests ---------- */

export type PdUser = { id: number; name: string; email: string; active: boolean }
export type RequestRow = {
    id: string; title: string; track: "invite" | "senior-living" | "other"; unverified: boolean; ownerId: number | null; ownerName: string; labels: string[]
    createdAt: string; updatedAt: string; archived: boolean; url: string
    person: { id: number | null; name: string; email: string; phone: string }
    answers: Record<string, string>; answerSource: "pipedrive" | "store" | "none"
}
const first = (v: any, key: string) => (Array.isArray(v) ? (v.find((x: any) => x.primary) ?? v[0])?.[key] ?? "" : "")

export async function listUsers(c: PipedriveClient): Promise<PdUser[]> {
    const r = await c.call<any[]>("GET", "/api/v1/users")
    return (r.data ?? []).map((u) => ({ id: u.id, name: u.name, email: u.email, active: u.active_flag !== false }))
}

export async function listRequests(c: PipedriveClient, m: Mapping | undefined, opts: { includeArchived?: boolean; updatedSince?: string } = {}): Promise<{ rows: RequestRow[]; users: PdUser[] }> {
    const page = async (path: string, since?: string) => {
        const out: any[] = []; let start = 0
        for (;;) {
            const r = await c.call<any[]>("GET", path, { query: { limit: 100, start, updated_since: since } })
            out.push(...(r.data ?? []))
            if (!r.extra?.more_items_in_collection) break
            start += 100
        }
        return out
    }
    // updated_since is documented for GET /leads only; GET /leads/archived has no such filter, so it is always read in full.
    const leads = [...(await page("/api/v1/leads", opts.updatedSince)), ...(opts.includeArchived ? await page("/api/v1/leads/archived") : [])]
    const ours = m ? new Set(Object.values(m.labelIds)) : null
    const labelName = m ? Object.fromEntries(Object.entries(m.labelIds).map(([k, v]) => [v, TRACK_LABELS[k as keyof typeof TRACK_LABELS]])) : {}
    // Ours = carries one of our labels, or (older leads created before setup) the adapter's title prefix.
    const mine = leads.filter((l) => (ours && (l.label_ids ?? []).some((x: string) => ours.has(x))) || /^(Invite request|Senior Living inquiry) ·/.test(l.title ?? ""))
    const users = await listUsers(c)
    const personIds = [...new Set(mine.map((l) => l.person_id).filter((x): x is number => typeof x === "number"))]
    const persons = new Map<number, any>()
    for (let i = 0; i < personIds.length; i += 100) {
        const r = await c.call<any[]>("GET", "/api/v2/persons", { query: { ids: personIds.slice(i, i + 100).join(",") } })
        for (const p of r.data ?? []) persons.set(p.id, p)
    }
    const fieldIdByKey = m ? Object.fromEntries(Object.entries(m.fieldKeys).map(([id, key]) => [key, id])) : {}
    const rows = mine.map((l): RequestRow => {
        const p = persons.get(l.person_id)
        const labels = (l.label_ids ?? []).map((id: string) => labelName[id]).filter(Boolean) as string[]
        const answers: Record<string, string> = {}
        for (const [key, id] of Object.entries(fieldIdByKey)) if (l[key] != null && l[key] !== "") answers[id as string] = String(l[key])
        const track = labels.includes(TRACK_LABELS["senior-living"]) || /^Senior Living/.test(l.title) ? "senior-living" : labels.includes(TRACK_LABELS.invite) || /^Invite/.test(l.title) ? "invite" : "other"
        return {
            id: l.id, title: l.title, track, unverified: labels.includes(TRACK_LABELS.unverified), ownerId: l.owner_id ?? null, ownerName: users.find((u) => u.id === l.owner_id)?.name ?? "",
            labels, createdAt: l.add_time, updatedAt: l.update_time, archived: !!l.is_archived, url: `${c.base}/leads/inbox/${l.id}`,
            person: { id: p?.id ?? null, name: p?.name ?? "", email: first(p?.emails, "value"), phone: first(p?.phones, "value") },
            answers, answerSource: Object.keys(answers).length ? "pipedrive" : "none",
        }
    })
    rows.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    return { rows, users }
}

/* ---------- actions ---------- */

export type ActionKey = "assign" | "labels" | "archive" | "unarchive" | "note" | "convert" | "delete"
export const ACTIONS: { key: ActionKey; label: string; method: string; path: string; danger?: boolean; needs?: string }[] = [
    { key: "assign", label: "Reassign owner", method: "PATCH", path: "/api/v1/leads/{id}", needs: "owner" },
    { key: "labels", label: "Set labels", method: "PATCH", path: "/api/v1/leads/{id}", needs: "labels" },
    { key: "archive", label: "Archive", method: "PATCH", path: "/api/v1/leads/{id}" },
    { key: "unarchive", label: "Unarchive", method: "PATCH", path: "/api/v1/leads/{id}" },
    { key: "note", label: "Add note", method: "POST", path: "/api/v1/notes", needs: "text" },
    { key: "convert", label: "Convert to deal", method: "POST", path: "/api/v2/leads/{id}/convert/deal" },
    { key: "delete", label: "Delete lead", method: "DELETE", path: "/api/v1/leads/{id}", danger: true },
]
export const actionCatalog = () => ACTIONS.map((a) => ({ ...a, tokens: tokenCost(a.method, a.path), scopes: endpointInfo(a.method, a.path)?.scopes ?? [] }))

export async function runAction(c: PipedriveClient, key: ActionKey, leadId: string, arg: { ownerId?: number; labelIds?: string[]; text?: string; reason?: string } = {}): Promise<unknown> {
    switch (key) {
        case "assign": if (!Number.isInteger(arg.ownerId)) throw new Error("ownerId (integer) required"); return (await c.call("PATCH", `/api/v1/leads/${leadId}`, { body: { owner_id: arg.ownerId } })).data
        case "labels": return (await c.call("PATCH", `/api/v1/leads/${leadId}`, { body: { label_ids: arg.labelIds ?? [] } })).data
        case "archive": return (await c.call("PATCH", `/api/v1/leads/${leadId}`, { body: { is_archived: true, ...(arg.reason ? { archive_reason: arg.reason } : {}) } })).data
        case "unarchive": return (await c.call("PATCH", `/api/v1/leads/${leadId}`, { body: { is_archived: false } })).data
        case "note": if (!arg.text?.trim()) throw new Error("text required"); return (await c.call("POST", "/api/v1/notes", { body: { content: arg.text.trim(), lead_id: leadId } })).data
        case "convert": return (await c.call("POST", `/api/v2/leads/${leadId}/convert/deal`, { body: {} })).data
        case "delete": return (await c.call("DELETE", `/api/v1/leads/${leadId}`)).data
    }
}
export const conversionStatus = (c: PipedriveClient, leadId: string, conversionId: string) => c.call("GET", `/api/v2/leads/${leadId}/convert/status/${conversionId}`).then((r) => r.data)
