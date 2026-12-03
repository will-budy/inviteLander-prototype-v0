import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { pipedriveCrm } from "../server/adapters/pipedrive.ts"
import type { InviteRequest } from "../server/types.ts"

/* Contract test: every request our Pipedrive adapter makes is checked against the endpoint index distilled from
   Pipedrive's own published reference (docs/pipedrive/index/endpoints.json, built by scripts/pipedrive/).
   It proves we match the DOCUMENTED API (method, path, version, required fields, field names and types, scopes).
   It does not prove a live account accepts it — that is the final activation stage. */

type Ep = { method: string; path: string; version: string; scopes: string[]; apiTokenAllowed: boolean; tokenCost: number | null; deprecated: boolean; success: string | null; body: null | { required: string[]; properties: Record<string, { type: string | null; enum: string[] | null }> }; responseData: null | { properties: string[] } }
const INDEX: Ep[] = JSON.parse(readFileSync(new URL("../docs/pipedrive/index/endpoints.json", import.meta.url), "utf8")).endpoints

const templ = (p: string) => p.replace(/\/\d+(?=\/|$)/g, "/{id}").replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}(?=\/|$)/g, "/{id}")
const find = (method: string, path: string) => INDEX.find((e) => e.method === method && e.path === templ(path))
const typeOk = (t: string | null, v: unknown) => t == null || (t === "integer" ? Number.isInteger(v) : t === "array" ? Array.isArray(v) : t === "object" ? typeof v === "object" && v !== null && !Array.isArray(v) : t === "number" ? typeof v === "number" : typeof v === t)

const req: InviteRequest = {
    id: "11111111-2222-3333-4444-555555555555", key: "+14155550123", verified: true, phone: "+14155550123", email: "ada@company.com", name: "Ada Lovelace",
    createdAt: "2026-12-02T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z", source: { questionSet: "qualifier" },
    answers: { role: "founder", companySize: "small", goals: ["inbox"], linkedin: "https://www.linkedin.com/in/ada" },
}

async function record(run: (crm: ReturnType<typeof pipedriveCrm>) => Promise<unknown>) {
    const calls: { method: string; path: string; body: Record<string, unknown>; headers: Record<string, string> }[] = []
    const f = (async (url: string, init: RequestInit) => {
        const u = new URL(String(url)); calls.push({ method: String(init.method), path: u.pathname, body: init.body ? JSON.parse(String(init.body)) : {}, headers: init.headers as Record<string, string> })
        return new Response(JSON.stringify({ success: true, data: { id: u.pathname.endsWith("/persons") ? 42 : "11111111-2222-3333-4444-555555555555" } }), { status: 200 })
    }) as unknown as typeof fetch
    await run(pipedriveCrm({ apiToken: "t", companyDomain: "budy" }, f))
    return calls
}

test("every adapter request is a documented, non-deprecated endpoint that an API token may call", async () => {
    const calls = await record(async (crm) => { const ref = await crm.createLead(req); await crm.updateLead(ref, req) })
    assert.ok(calls.length >= 5)
    for (const c of calls) {
        const ep = find(c.method, c.path)
        assert.ok(ep, `${c.method} ${c.path} is not in the documented API index`)
        assert.equal(ep.deprecated, false, `${c.method} ${c.path} is deprecated`)
        assert.ok(ep.apiTokenAllowed, `${c.path} does not allow api_key auth`)
        assert.ok(c.headers["x-api-token"], "api token must be sent as x-api-token")
        assert.equal(c.headers["Content-Type"], "application/json")
    }
})

test("every adapter request body: required fields present, only documented fields, correct types", async () => {
    const calls = await record(async (crm) => { const ref = await crm.createLead(req); await crm.updateLead(ref, req) })
    for (const c of calls) {
        const ep = find(c.method, c.path)!
        for (const k of ep.body?.required ?? []) assert.ok(k in c.body, `${c.method} ${c.path} missing required "${k}"`)
        for (const [k, v] of Object.entries(c.body)) {
            const spec = ep.body?.properties[k]
            assert.ok(spec, `${c.method} ${c.path}: "${k}" is not a documented body field`)
            assert.ok(typeOk(spec.type, v), `${c.method} ${c.path}: "${k}" should be ${spec.type}`)
        }
    }
})

test("leads need a person or organization, and notes need content (documented preconditions)", async () => {
    const calls = await record((crm) => crm.createLead(req))
    const lead = calls.find((c) => c.path.endsWith("/leads"))!
    assert.ok("person_id" in lead.body || "organization_id" in lead.body)
    assert.equal(typeof lead.body.person_id, "number", "person_id must be the integer returned by the person create")
    assert.equal(typeof calls.find((c) => c.path.endsWith("/notes"))!.body.content, "string")
})

test("person contact details use the v2 shape (emails/phones object arrays with a value)", async () => {
    const calls = await record((crm) => crm.createLead(req))
    const person = calls[0].body as { emails?: { value: string }[]; phones?: { value: string }[] }
    assert.equal(person.emails?.[0].value, "ada@company.com")
    assert.equal(person.phones?.[0].value, "+14155550123")
    assert.ok(!("email" in person) && !("phone" in person), "v1 singular fields are not part of the v2 person")
})

test("the response fields the adapter reads exist in the documented responses", () => {
    assert.ok(find("POST", "/api/v2/persons")!.responseData!.properties.includes("id"))
    assert.ok(find("POST", "/api/v1/leads")!.responseData!.properties.includes("id"))
    assert.equal(find("POST", "/api/v1/leads")!.success, "201")
})

test("scopes the integration needs are the ones the reference documents (least privilege)", () => {
    const need = ["POST /api/v2/persons", "PATCH /api/v2/persons/{id}", "POST /api/v1/leads", "POST /api/v1/notes"].map((s) => { const [m, p] = s.split(" "); return find(m, p)! })
    const scopes = [...new Set(need.flatMap((e) => e.scopes))].sort()
    assert.deepEqual(scopes, ["contacts:full", "deals:full", "leads:full"])
})
