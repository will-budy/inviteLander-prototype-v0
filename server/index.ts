import { serve } from "@hono/node-server"
import { createApp } from "./app.ts"
import { loadDeps } from "./config.ts"

const { deps, port } = loadDeps(process.env)
serve({ fetch: createApp(deps).fetch, port }, (info) => {
    const m = deps.modes
    console.log(`[invite-api] listening on http://localhost:${info.port}`)
    console.log(`[invite-api] sms=${m.sms} crm=${m.crm} notify=${m.notify}${deps.devRoutes ? " · dev routes on" : ""}`)
    if (m.sms === "fake") console.log("[invite-api] fake SMS: use code 123456")
})
