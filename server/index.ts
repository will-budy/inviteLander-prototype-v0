import { serve } from "@hono/node-server"
import { createApp } from "./app.ts"
import type { readiness } from "./readiness.ts"
import { loadDeps } from "./config.ts"

const { deps, port } = loadDeps(process.env)
serve({ fetch: createApp(deps).fetch, port }, (info) => {
    const m = deps.modes
    console.log(`[invite-api] listening on http://localhost:${info.port}`)
    console.log(`[invite-api] sms=${m.sms} crm=${m.crm} notify=${m.notify}${deps.devRoutes ? " · dev routes on" : ""}`)
    const r = (deps.readiness?.() ?? { items: [], summary: {} }) as ReturnType<typeof readiness>
    if (r.items.length) { console.log(`[invite-api] readiness: ${r.summary.ok} ok, ${r.summary.missing} missing, ${r.summary.warn} warnings`); for (const i of r.items.filter((x) => x.status === "missing")) console.log(`[invite-api]   missing: ${i.label}${i.needs ? ` (${i.needs.join(", ")})` : ""}`) }
    if (deps.staticDir) console.log(`[invite-api] serving the built app from ${deps.staticDir}`)
    if (m.sms === "fake") console.log("[invite-api] fake SMS: use code 123456")
})
