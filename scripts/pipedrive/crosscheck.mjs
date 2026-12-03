// Cross-check the structured index (from embedded page data) against the rendered reference markdown, an independent
// representation of the same pages: method/path present, token cost equal, required body fields marked required.
import { readFile, writeFile } from "node:fs/promises"
const idx = JSON.parse(await readFile("docs/pipedrive/index/endpoints.json", "utf8")).endpoints
const cache = {}, issues = []
let checked = 0
for (const e of idx) {
    const md = (cache[e.entity] ??= await readFile(`docs/pipedrive/_sources/pages/${e.entity}.md`, "utf8"))
    const at = md.indexOf(`\n${e.method}\n\n${e.path}\n`) >= 0 ? md.indexOf(`\n${e.method}\n\n${e.path}\n`) : md.indexOf(`\n${e.method}\n\n${e.path.replace(/\/$/, "")}/\n`)
    if (at < 0) { issues.push(`${e.entity}: ${e.method} ${e.path} (${e.operationId}) missing from rendered page`); continue }
    const section = md.slice(Math.max(0, md.lastIndexOf("##### Cost", at)), at + 4000).split("\n#### ")[0]
    const cost = section.match(/##### Cost\s+(\d+)/)?.[1]
    if (cost && e.tokenCost != null && Number(cost) !== e.tokenCost) issues.push(`${e.entity}: ${e.method} ${e.path} cost index=${e.tokenCost} page=${cost}`)
    for (const k of e.body?.required ?? []) if (!new RegExp(`\\n${k.replace(/_/g, "\\\\_")}\\n\\n\\w+\\n\\n(?:[^\\n]*\\n\\n){0,40}?required\\n`).test(section)) issues.push(`${e.entity}: ${e.method} ${e.path} body "${k}" required in index but not marked required on page`)
    checked++
}
const out = `# Cross-check: structured index vs rendered reference\n\nChecked ${checked}/${idx.length} endpoint versions. Issues: ${issues.length}\n\n${issues.map((i) => `- ${i}`).join("\n") || "None."}\n`
await writeFile("docs/pipedrive/index/crosscheck.md", out)
console.log(out.slice(0, 1500))
