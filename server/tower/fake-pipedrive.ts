/* An in-memory stand-in for the Pipedrive endpoints the tower uses, as a fetch implementation. The real client code
   runs against it unchanged (demo mode, tests). It only knows documented endpoints; anything else is a 404 so a wrong
   call fails loudly. Response shapes follow docs/pipedrive/index/endpoints.json. */
import { pdEndpoint } from "../validation/docs.ts"
type Json = Record<string, any>
export function fakePipedrive(opts: {
    domain?: string; latency?: number
    /** "read-only": every write returns 403, like a token without write scopes. */
    restrict?: "read-only"
    /** Failure injection: return a Response to short-circuit a call (n = 1-based call count). */
    inject?: (method: string, path: string, n: number) => Response | undefined
} = {}) {
    let calls = 0
    const db = {
        webhooks: [] as Record<string, any>[],
        users: [
            { id: 1, name: "Will Olson", email: "will@budy.bot", active_flag: true },
            { id: 2, name: "Jae Park", email: "jae@budy.bot", active_flag: true },
            { id: 3, name: "Sam Rivera", email: "sam@budy.bot", active_flag: true },
        ] as Json[],
        labels: [] as Json[], fields: [] as Json[], persons: [] as Json[], leads: [] as Json[], notes: [] as Json[], deals: [] as Json[],
        conversions: new Map<string, Json>(), seq: { person: 100 },
    }
    let dailyLeft = 29_000
    const now = () => new Date().toISOString().replace("T", " ").slice(0, 19)
    const uuid = () => crypto.randomUUID()
    const reply = (status: number, body: Json) => new Response(JSON.stringify(body), {
        status, headers: { "content-type": "application/json", "x-ratelimit-limit": "20", "x-ratelimit-remaining": "19", "x-daily-requests-left": String(--dailyLeft) },
    })
    /* Schema-complete: every documented response property is present (null when the fake has no value), so code is
       never tested against a thinner response than the real API sends. Source: responseData in docs/pipedrive/index. */
    let cur = { method: "GET", path: "/" }
    const fill = (data: unknown): unknown => {
        const props: string[] = (pdEndpoint(cur.method, cur.path)?.responseData as { properties?: string[] } | undefined)?.properties ?? []
        if (!props.length) return data
        const one = (o: unknown) => (o && typeof o === "object" && !Array.isArray(o) ? { ...Object.fromEntries(props.map((k) => [k, null])), ...(o as Json) } : o)
        return Array.isArray(data) ? data.map(one) : one(data)
    }
    const ok = (data: unknown, extra?: Json, status = 200) => reply(status, { success: true, data: fill(data), ...(extra ? { additional_data: extra } : {}) })
    const err = (status: number, error: string) => reply(status, { success: false, error })
    const page = (rows: Json[], q: URLSearchParams) => {
        const start = Number(q.get("start") ?? 0), limit = Number(q.get("limit") ?? 100)
        return ok(rows.slice(start, start + limit), { start, limit, more_items_in_collection: start + limit < rows.length })
    }

    const handler = async (url: string, init: RequestInit = {}): Promise<Response> => {
        if (opts.latency) await new Promise((r) => setTimeout(r, opts.latency))
        const u = new URL(url), method = String(init.method ?? "GET"), path = u.pathname, q = u.searchParams
        const hh = new Headers(init.headers as HeadersInit | undefined), headers: Record<string, string> = Object.fromEntries(hh.entries())
        calls++; cur = { method, path }
        const injected = opts.inject?.(method, path, calls); if (injected) return injected
        const bearer = /^Bearer (.+)$/.exec(headers["authorization"] ?? "")?.[1], tokenOk = (headers["x-api-token"] && headers["x-api-token"] !== "bad-token") || (bearer && bearer !== "bad")
        if (!tokenOk) return err(401, "unauthorized access")
        if (opts.restrict === "read-only" && method !== "GET") return err(403, "You do not have permission to perform this action")
        const body: Json = init.body ? JSON.parse(String(init.body)) : {}
        let m: RegExpMatchArray | null

        if (method === "GET" && path === "/api/v1/users/me") return ok({ ...db.users[0], company_id: 1, company_name: "Demo Co", company_domain: opts.domain ?? "demo" })
        if (method === "GET" && path === "/api/v1/users") return ok(db.users)
        if (method === "GET" && path === "/api/v1/permissionSets") return opts.restrict ? err(403, "admin scope required") : ok([{ id: "p1", name: "Admin" }])
        if (path === "/api/v1/webhooks" && method === "GET") return ok(db.webhooks.map(({ http_auth_password, ...w }) => w))
        if (path === "/api/v1/webhooks" && method === "POST") { const w = { id: db.webhooks.length + 1, ...body }; db.webhooks.push(w); return ok({ ...w }, undefined, 201) }
        const wh = /^\/api\/v1\/webhooks\/(\d+)$/.exec(path)
        if (wh && method === "DELETE") { db.webhooks = db.webhooks.filter((w) => w.id !== Number(wh[1])); return ok({ id: Number(wh[1]) }) }
        if (path === "/api/v1/leadLabels") {
            if (method === "GET") return ok(db.labels)
            if (method === "POST") {
                if (!body.name) return err(400, "name required")
                const l = { id: uuid(), name: body.name, color: body.color ?? "blue", add_time: now(), update_time: now() }
                db.labels.push(l); return ok(l)
            }
        }
        if (path === "/api/v2/dealFields") {
            if (method === "GET") return ok(db.fields, { next_cursor: null })
            if (method === "POST") {
                if (!body.field_name || !body.field_type) return err(400, "field_name and field_type required")
                const f = { field_name: body.field_name, field_code: (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "").slice(0, 40), field_type: body.field_type, is_custom_field: true }
                db.fields.push(f); return ok(f)
            }
        }
        if (method === "POST" && path === "/api/v2/persons") {
            const p = { id: ++db.seq.person, name: body.name, emails: body.emails ?? [], phones: body.phones ?? [], owner_id: 1, add_time: now(), update_time: now() }
            db.persons.push(p); return ok(p)
        }
        if (method === "GET" && path === "/api/v2/persons") {
            const ids = (q.get("ids") ?? "").split(",").filter(Boolean).map(Number)
            return ok(db.persons.filter((p) => !ids.length || ids.includes(p.id)), { next_cursor: null })
        }
        if ((m = path.match(/^\/api\/v2\/persons\/(\d+)$/)) && method === "DELETE") {
            const i = db.persons.findIndex((x) => x.id === Number(m![1])); if (i < 0) return err(404, "not found")
            db.persons.splice(i, 1); return ok({ id: Number(m[1]) })
        }
        if (method === "GET" && path === "/api/v2/deals") {
            const since = q.get("updated_since"); const rows = db.deals.filter((d) => !since || d.update_time >= since.replace("T", " ").replace("Z", ""))
            return ok(rows, { next_cursor: null })
        }
        if ((m = path.match(/^\/api\/v2\/deals\/(\d+)$/)) && method === "PATCH") { const d = db.deals.find((x) => x.id === Number(m![1])); if (!d) return err(404, "not found"); Object.assign(d, body, { update_time: now() }); return ok(d) }
        if ((m = path.match(/^\/api\/v2\/deals\/(\d+)$/)) && method === "DELETE") { const i = db.deals.findIndex((x) => x.id === Number(m![1])); if (i >= 0) db.deals.splice(i, 1); return ok({ id: Number(m[1]) }) }
        if ((m = path.match(/^\/api\/v2\/persons\/(\d+)$/)) && method === "PATCH") {
            const p = db.persons.find((x) => x.id === Number(m![1])); if (!p) return err(404, "not found")
            Object.assign(p, body, { update_time: now() }); return ok(p)
        }
        if (method === "POST" && path === "/api/v1/leads") {
            if (!body.title) return err(400, "title required")
            if (body.person_id == null && body.organization_id == null) return err(400, "person_id or organization_id required")
            const l = { id: uuid(), owner_id: 1, creator_id: 1, label_ids: [], is_archived: false, source_name: "API", origin: "API", add_time: now(), update_time: now(), ...body }
            db.leads.push(l); return ok(l, undefined, 201)
        }
        if (method === "GET" && (path === "/api/v1/leads" || path === "/api/v1/leads/archived")) {
            const arch = path.endsWith("archived")
            let rows = db.leads.filter((l) => !!l.is_archived === arch)
            const since = q.get("updated_since")
            if (since) rows = rows.filter((l) => l.update_time >= since.replace("T", " ").replace("Z", ""))
            return page(rows, q)
        }
        if ((m = path.match(/^\/api\/v1\/leads\/([0-9a-f-]{36})$/))) {
            const i = db.leads.findIndex((l) => l.id === m![1])
            if (i < 0) return err(404, "Lead not found")
            if (method === "GET") return ok(db.leads[i])
            if (method === "PATCH") { Object.assign(db.leads[i], body, { update_time: now() }); return ok(db.leads[i]) }
            if (method === "DELETE") { db.leads.splice(i, 1); return ok({ id: m[1] }) }
        }
        if (method === "POST" && path === "/api/v1/notes") {
            if (!body.content) return err(400, "content required")
            const n = { id: db.notes.length + 1, add_time: now(), ...body }; db.notes.push(n); return ok(n)
        }
        if (method === "GET" && path === "/api/v1/notes") return page(db.notes.filter((n) => !q.get("lead_id") || n.lead_id === q.get("lead_id")), q)
        if ((m = path.match(/^\/api\/v2\/leads\/([0-9a-f-]{36})\/convert\/deal$/)) && method === "POST") {
            const l = db.leads.find((x) => x.id === m![1]); if (!l) return err(404, "Lead not found")
            const cid = uuid()
            const dealId = 900 + db.conversions.size; db.deals.push({ id: dealId, title: l.title, owner_id: l.owner_id, stage_id: 1, status: "open", pipeline_id: 1, add_time: now(), update_time: now() })
            db.conversions.set(cid, { lead_id: l.id, deal_id: dealId, conversion_id: cid, status: "completed" })
            l.is_archived = true; l.archive_reason = "converted"
            return ok({ conversion_id: cid })
        }
        if ((m = path.match(/^\/api\/v2\/leads\/([0-9a-f-]{36})\/convert\/status\/([0-9a-f-]{36})$/))) {
            const c = db.conversions.get(m[2]); return c ? ok(c) : err(404, "not found")
        }
        return err(404, `fake Pipedrive has no ${method} ${path}`)
    }
    return { fetch: handler as unknown as typeof fetch, db }
}
