// Distil the raw corpus into one machine-readable endpoint index (docs/pipedrive/index/endpoints.json).
// Every record carries its source URL; nothing here is invented: fields absent from the source stay null.
import { readdir, readFile, writeFile } from "node:fs/promises"
const SRC = "docs/pipedrive/_sources", OUT = "docs/pipedrive/index"
const manifest = JSON.parse(await readFile(`${SRC}/manifest.json`, "utf8"))

const schemaOf = (c) => c?.content?.["application/json"]?.schema ?? null
// Flatten a (possibly allOf-composed) object schema to { props, required }.
function flat(s) {
    if (!s) return null
    let props = { ...(s.properties ?? {}) }, required = [...(s.required ?? [])]
    for (const part of [...(s.allOf ?? []), ...(s.oneOf?.slice(0, 1) ?? [])]) {
        const f = flat(part); if (!f) continue
        Object.assign(props, f.props); required.push(...f.required)
    }
    return { props, required: [...new Set(required)] }
}
const brief = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { type: v.type ?? null, format: v.format ?? null, enum: v.enum ?? null, nullable: !!v.nullable, description: (v.description ?? "").slice(0, 200) }]))

const records = []
for (const e of manifest.entities) {
    if (e.name === "_root") continue
    const doc = JSON.parse(await readFile(`${SRC}/entities/${e.name}.json`, "utf8"))
    for (const op of doc.entity?.paths ?? []) {
        for (const v of op.versions ?? []) {
            const body = flat(schemaOf(v.requestBody))
            const okCode = Object.keys(v.responses ?? {}).find((c) => c.startsWith("2"))
            const resp = flat(schemaOf(v.responses?.[okCode]))
            const dataSchema = resp?.props?.data
            records.push({
                entity: e.name, operationId: op.operationId, summary: op.summary, method: v.method.toUpperCase(),
                path: `/api/${v.version}${op.path}`, version: v.version,
                scopes: (v.security ?? []).flatMap((s) => s.oauth2 ?? []), apiTokenAllowed: (v.security ?? []).some((s) => "api_key" in s),
                tokenCost: v["x-token-cost"] ?? null, deprecated: !!v.deprecated,
                params: (v.parameters ?? []).map((p) => ({ in: p.in, name: p.name, required: !!p.required, type: p.schema?.type ?? null, enum: p.schema?.enum ?? null })),
                body: body ? { required: body.required, properties: brief(body.props) } : null,
                success: okCode ?? null,
                responseData: dataSchema ? { title: dataSchema.title ?? null, type: dataSchema.type ?? null, properties: Object.keys(flat(dataSchema.items ?? dataSchema)?.props ?? {}) } : null,
                source: doc.url, retrievedAt: doc.retrievedAt,
            })
        }
    }
}
records.sort((a, b) => (a.path + a.method).localeCompare(b.path + b.method))
await writeFile(`${OUT}/endpoints.json`, JSON.stringify({ generatedFrom: manifest.retrievedAt, count: records.length, endpoints: records }, null, 1))
const byEntity = {}; for (const r of records) byEntity[r.entity] = (byEntity[r.entity] ?? 0) + 1
console.log(records.length, "endpoint versions", byEntity.Leads, "leads", byEntity.Persons, "persons", byEntity.Notes, "notes", byEntity.Webhooks, "webhooks")
