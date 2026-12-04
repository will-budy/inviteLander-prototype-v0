// Distil the crawled Slack method pages into docs/slack/index/methods.json (HTTP verb, tier, scopes, content types, required args).
import { readdir, readFile, writeFile } from "node:fs/promises"
const dir = "docs/slack/_sources/pages", out = []
for (const f of (await readdir(dir)).filter((f) => f.startsWith("reference__methods__"))) {
    const md = await readFile(`${dir}/${f}`, "utf8")
    const fm = md.match(/\n---\n([\s\S]*?)\n---\n/)?.[1] ?? ""
    const get = (k) => fm.match(new RegExp(`^${k}: "?([^"\\n]*)"?`, "m"))?.[1] ?? null
    const bot = fm.match(/bot: \[([^\]]*)\]/)?.[1]?.replace(/"/g, "").split(",").map((s) => s.trim()).filter(Boolean) ?? []
    const ct = [...(md.match(/\*\*Content types\*\*([\s\S]*?)\*\*Rate Limits/)?.[1] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1])
    const req = md.match(/### Required arguments([\s\S]*?)(### Optional arguments|## Usage info|## Response)/)?.[1] ?? ""
    const required = [...req.matchAll(/\*\*`(\w+)`\*\*/g)].map((m) => m[1]).filter((n) => n !== "token")
    out.push({ method: get("method_name"), http: get("http_method"), tier: get("rate_limit"), botScopes: bot, contentTypes: ct, required, source: md.match(/^<!-- source: (\S+)/)?.[1] ?? null })
}
out.sort((a, b) => a.method.localeCompare(b.method))
await writeFile("docs/slack/index/methods.json", JSON.stringify({ count: out.length, methods: out }, null, 1))
console.log(out.map((m) => `${m.method} ${m.http} ${m.tier} [${m.required}] ${m.contentTypes.length}ct`).join("\n"))
