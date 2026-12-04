/* Docs verdicts: does a recorded call match the endpoint indexes distilled from Pipedrive's and Slack's own docs
   (docs/pipedrive/index/endpoints.json, docs/slack/index/methods.json)? Used by the recorder for every call. */
import { readFileSync } from "node:fs"

type PdEp = { method: string; path: string; operationId: string; version: string; scopes: string[]; tokenCost: number | null; params: { name: string }[]; body: null | { required: string[]; properties: Record<string, unknown> }; responseData: null | { properties: string[] } }
type SlEp = { method: string; http: string; contentTypes: string[]; required: string[]; botScopes: string[] }
const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"))
export const PD: PdEp[] = load("../../docs/pipedrive/index/endpoints.json").endpoints
export const SL: SlEp[] = load("../../docs/slack/index/methods.json").methods

export const pdNorm = (p: string) => p.replace(/\/\d+(?=\/|$)/g, "/{id}").replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}(?=\/|$)/g, "/{id}")
const anyId = (p: string) => p.replace(/\{[a-z_]+\}/g, "{id}")
export const pdEndpoint = (method: string, path: string) => PD.find((e) => e.method === method && anyId(e.path) === anyId(pdNorm(path)))
export const slackMethod = (name: string) => SL.find((m) => m.method === name)

export type Verdict = { verdict: "match" | "mismatch" | "n/a"; reasons: string[]; operation?: string }
const HASH = /^[0-9a-f]{40}$/

export function verdictPipedrive(method: string, path: string, queryNames: string[], body: Record<string, unknown> | undefined, allowExtra: Set<string>): Verdict {
    const ep = pdEndpoint(method, path)
    if (!ep) return { verdict: "mismatch", reasons: [`${method} ${pdNorm(path)} is not in the documented API`] }
    const reasons: string[] = []
    for (const q of queryNames) if (!ep.params.some((p) => p.name === q)) reasons.push(`query "${q}" is not documented`)
    for (const k of ep.body?.required ?? []) if (!body || !(k in body)) reasons.push(`missing required body field "${k}"`)
    if (body && ep.body) for (const k of Object.keys(body)) if (!(k in ep.body.properties) && !allowExtra.has(k) && !HASH.test(k)) reasons.push(`body field "${k}" is not documented`)
    return { verdict: reasons.length ? "mismatch" : "match", reasons, operation: ep.operationId }
}

export function verdictSlack(name: string, verb: string, args: Record<string, unknown>, jsonBody: boolean): Verdict {
    const m = slackMethod(name)
    if (!m) return { verdict: "mismatch", reasons: [`method ${name} is not in the documented index`] }
    const reasons: string[] = []
    if (verb !== m.http) reasons.push(`documented as ${m.http}, called with ${verb}`)
    if (jsonBody && !m.contentTypes.includes("application/json")) reasons.push("JSON body is not an accepted content type for this method")
    for (const r of m.required) if (r !== "token" && !(r in args)) reasons.push(`missing required argument "${r}"`)
    return { verdict: reasons.length ? "mismatch" : "match", reasons, operation: name }
}

/** Top-level fields in a live response that the docs do not list (custom-field hashes are expected and ignored). */
export function unknownResponseFields(method: string, path: string, data: unknown): string[] {
    const ep = pdEndpoint(method, path)
    if (!ep?.responseData) return []
    const obj = Array.isArray(data) ? data[0] : data
    if (!obj || typeof obj !== "object") return []
    const known = new Set(ep.responseData.properties)
    return Object.keys(obj).filter((k) => !known.has(k) && !HASH.test(k))
}
