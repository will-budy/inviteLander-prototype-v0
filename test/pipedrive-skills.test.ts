import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"

/* Validates the Pipedrive skills against the saved official documentation: every endpoint a skill names must exist in the
   endpoint index, quoted token costs/scopes must match, and quoted guide facts must appear in the saved guides. */

const root = new URL("../", import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), "utf8")
const INDEX: { method: string; path: string; tokenCost: number | null; scopes: string[]; success: string | null; version: string }[] = JSON.parse(read("docs/pipedrive/index/endpoints.json")).endpoints
const skills = readdirSync(new URL(".claude/skills/", root)).map((d) => ({ dir: d, text: read(`.claude/skills/${d}/SKILL.md`) }))
const guide = (n: string) => read(`docs/pipedrive/_sources/guides/${n}.md`).replace(/\s+/g, " ")
const find = (m: string, p: string) => INDEX.find((e) => e.method === m && e.path === p)

test("every skill has valid frontmatter and its name matches its folder", () => {
    for (const s of skills) {
        const fm = s.text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/)
        assert.ok(fm, `${s.dir}: bad frontmatter`)
        assert.equal(fm[1], s.dir)
        assert.ok(fm[2].length > 60 && fm[2].length < 400, `${s.dir}: description length`)
    }
})

test("every 'METHOD /api/vN/path' a skill cites exists in the endpoint index", () => {
    const missing: string[] = []
    let n = 0
    for (const s of skills) for (const m of s.text.matchAll(/\b(GET|POST|PUT|PATCH|DELETE)(?:\/(?:GET|POST|PUT|PATCH|DELETE))* `?(\/api\/v[12]\/[A-Za-z0-9_{}\/]+)/g)) {
        const path = m[2].replace(/\/$/, "").replace(/\{[A-Za-z]+\}/g, "{id}"); n++
        if (!find(m[1], path)) missing.push(`${s.dir}: ${m[1]} ${path}`)
    }
    assert.ok(n > 40, `expected many citations, saw ${n}`)
    assert.deepEqual(missing, [])
})

test("quoted endpoint versions, costs and scopes match the index", () => {
    assert.equal(find("POST", "/api/v1/leads")?.success, "201")
    assert.equal(find("POST", "/api/v1/leads")?.tokenCost, 10)
    assert.equal(find("GET", "/api/v1/leads")?.tokenCost, 20)
    assert.equal(find("GET", "/api/v1/leads/{id}")?.tokenCost, 2)
    assert.equal(find("DELETE", "/api/v1/leads/{id}")?.tokenCost, 6)
    assert.equal(find("POST", "/api/v2/leads/{id}/convert/deal")?.tokenCost, 40)
    assert.equal(find("GET", "/api/v2/leads/search")?.tokenCost, 20)
    assert.equal(find("GET", "/api/v1/users/find")?.tokenCost, 40)
    assert.equal(find("GET", "/api/v1/users/me")?.tokenCost, 2)
    assert.equal(find("GET", "/api/v1/userSettings")?.tokenCost, 2)
    assert.equal(find("GET", "/api/v2/persons/search")?.tokenCost, 20)
    assert.equal(find("POST", "/api/v2/persons")?.tokenCost, 5)
    assert.equal(find("POST", "/api/v1/notes")?.tokenCost, 10)
    assert.deepEqual(find("POST", "/api/v1/notes")?.scopes.sort(), ["contacts:full", "deals:full"])
    assert.deepEqual(find("GET", "/api/v1/permissionSets")?.scopes, ["admin"])
    assert.deepEqual(find("POST", "/api/v1/projects")?.scopes, ["projects:full"])
    assert.equal(find("POST", "/api/v1/mailbox/mailThreads"), undefined, "skill claims no mail-send endpoint")
    assert.equal(INDEX.filter((e) => e.path.startsWith("/api/v1/webhooks")).length, 3)
    assert.equal(find("PUT", "/api/v1/webhooks/{id}"), undefined, "skill claims webhooks cannot be updated")
    assert.equal(find("POST", "/api/v1/leads")?.version, "v1")
    assert.equal(find("PATCH", "/api/v1/leads/{id}")?.version, "v1")
})

test("lead create body matches what pipedrive-leads says", () => {
    const body = (INDEX as any[]).find((e) => e.method === "POST" && e.path === "/api/v1/leads").body
    assert.deepEqual(body.required, ["title"])
    for (const f of ["owner_id", "label_ids", "person_id", "organization_id", "value", "expected_close_date", "visible_to", "was_seen"]) assert.ok(body.properties[f], f)
    assert.equal(body.properties.label_ids.type, "array")
    const label = (INDEX as any[]).find((e) => e.method === "POST" && e.path === "/api/v1/leadLabels").body.properties.color.enum
    assert.deepEqual([...label].sort(), ["blue", "brown", "dark-gray", "gray", "green", "orange", "pink", "purple", "red", "yellow"])
    const hook = (INDEX as any[]).find((e) => e.method === "POST" && e.path === "/api/v1/webhooks").body
    assert.ok(hook.required.includes("name"), "reference marks webhook name required (skill says send it)")
})

test("quoted facts appear in the saved official guides", () => {
    const rl = guide("core-api-concepts-rate-limiting")
    for (const f of ["30,000 base tokens", "Lite | 1", "Ultimate | 7", "429", "rolling 2-second window", "20 requests per 2 seconds", "480 requests per 2 seconds", "10 requests per 2 seconds", "x-daily-requests-left", "x-ratelimit-remaining"]) assert.ok(rl.includes(f), f)
    const wh = guide("guide-for-webhooks-v2")
    for (const f of ["timeout of 10 seconds", "after 3, 30 and 150 seconds", "3 consecutive days", "40 different webhooks per user", "must not redirect", "`lead`", "not** subject to our API rate limit"]) assert.ok(wh.includes(f), f)
    const oa = guide("marketplace-oauth-authorization")
    for (const f of ["expires in **5 minutes**", "**60 days**", "HTTP Basic Auth", "authorization_code", "api_domain"]) assert.ok(oa.includes(f), f)
    const au = guide("core-api-concepts-authentication")
    assert.ok(au.includes("`x-api-token` header") && au.includes("only have one active API token"))
    const pg = guide("core-api-concepts-pagination")
    assert.ok(pg.includes("maximum `limit` value is 500") && pg.includes("next_cursor"))
    const cf = guide("core-api-concepts-custom-fields")
    assert.ok(cf.includes("Leads inherit all deals' custom fields") && cf.includes("40-character hashes") && cf.includes("_currency"))
    const al = guide("adding-a-lead")
    assert.ok(al.includes("be linked to either a Person or an Organization") && al.includes("PATCH"))
    const ls = read("docs/pipedrive/_sources/pages/LeadSources.md")
    assert.ok(ls.includes("GET") && !ls.includes("\nPOST\n"), "lead sources are read-only")
})

test("webhook retry/idempotency claims: 'meta.id' is documented as an id in the payload", () => {
    const wh = guide("guide-for-webhooks-v2")
    assert.ok(/"id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"/.test(read("docs/pipedrive/_sources/guides/guide-for-webhooks-v2.md")))
    const metaId = wh.match(/`"id"`[^`]{0,400}/)?.[0]
    assert.ok(metaId, "meta.id explanation exists in guide")
    console.log("meta.id doc:", metaId)
})
