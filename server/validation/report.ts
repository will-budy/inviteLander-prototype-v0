/* Exports: Markdown / JSON / cURL for pasting into a bug report. Tokens are always redacted at capture; emails and
   phones are masked here unless the caller opts out. */
import { maskPII, type CallRecord } from "./recorder.ts"
import type { RunRecord } from "./suite.ts"

const ICON = { pass: "✅", fail: "❌", warn: "⚠️", skip: "⏭", manual: "✋" } as const
const m = <T>(v: T, mask: boolean): T => (mask ? (maskPII(v) as T) : v)

export function curlFor(r: CallRecord, domain = "COMPANY"): string {
    if (r.integration === "slack") {
        const get = r.method === "GET"
        const qs = get && Object.keys(r.query).length ? "?" + new URLSearchParams(r.query).toString() : ""
        return `curl -sS ${get ? "" : "-X POST "}"https://slack.com/api/${r.path}${qs}" -H "Authorization: Bearer $SLACK_BOT_TOKEN"${get ? "" : ` -H "Content-Type: application/json; charset=utf-8" --data '${JSON.stringify(r.reqBody ?? {})}'`}`
    }
    const path = r.path.replace(/\{id\}/g, "ID")
    const qs = Object.keys(r.query).length ? "?" + new URLSearchParams(r.query).toString() : ""
    return `curl -sS -X ${r.method} "https://${domain}.pipedrive.com${path}${qs}" -H "x-api-token: $PIPEDRIVE_API_TOKEN" -H "Content-Type: application/json"${r.reqBody === undefined ? "" : ` --data '${JSON.stringify(r.reqBody)}'`}`
}

export function toMarkdown(run: RunRecord, calls: CallRecord[], o: { mask: boolean; onlyFailures?: boolean; domain?: string } = { mask: true }): string {
    const L: string[] = []
    L.push(`# Validation run ${run.id} (${run.tier}, ${run.envTag})`, "", `Target: ${run.target}  `, `Started ${run.startedAt}${run.finishedAt ? `, finished ${run.finishedAt}` : ""}  `,
        `Calls ${run.calls}, estimated tokens ${run.tokens}  `, `Result: ${Object.entries(run.summary).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(", ")}${run.aborted ? ` (aborted: ${run.aborted})` : ""}`, "")
    if (run.orphans.length) L.push(`**Leftover records (clean up with the sweeper):** ${run.orphans.map((x) => `${x.kind} ${x.id}`).join(", ")}`, "")
    for (const c of run.checks) {
        if (o.onlyFailures && (c.status === "pass" || c.status === "skip")) continue
        L.push(`## ${ICON[c.status]} ${c.id}  (${c.ms} ms)`)
        for (const s of c.steps) {
            L.push(`- ${ICON[s.status]} **${s.id}**: ${s.title}${s.detail ? ` — ${m(s.detail, o.mask)}` : ""}`)
            if (s.status === "fail" || s.status === "warn") for (const id of s.callIds) {
                const r = calls.find((x) => x.id === id); if (!r) continue
                L.push(`  - \`${r.method} ${r.path}\` → ${r.status || "network error"} in ${r.ms} ms${r.errorClass ? ` [${r.errorClass}]` : ""}${r.docs.verdict === "mismatch" ? ` · docs: ${r.docs.reasons.join("; ")}` : ""}`)
                if (!r.ok) L.push("    ```json", "    " + JSON.stringify(m({ request: r.reqBody, response: r.resBody }, o.mask)), "    ```", `    \`${curlFor(r, o.domain)}\``)
            }
        }
        L.push("")
    }
    return L.join("\n")
}
export const toJson = (run: RunRecord, calls: CallRecord[], mask: boolean) => JSON.stringify(m({ run, calls }, mask), null, 2)
export const callsToCurl = (calls: CallRecord[], domain?: string) => calls.map((r) => `# ${r.id} ${r.status} ${r.ms}ms\n${curlFor(r, domain)}`).join("\n\n")
