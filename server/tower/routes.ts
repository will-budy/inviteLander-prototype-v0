/* Control-tower API. Holds third-party credentials and can write to Pipedrive/Slack, so it is localhost-only:
   requests whose Host is not a loopback name are refused, and it can be turned off with TOWER=off. */
import { Hono, type Context } from "hono"
import { ACTIONS, fieldSpecs, type ActionKey } from "./pipedrive.ts"
import type { Tower } from "./service.ts"
import { buildMessage, sampleData } from "./messages.ts"

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/
export function towerRoutes(t: Tower) {
    const app = new Hono()
    app.use("*", async (c, next) => {
        const host = (c.req.header("host") ?? "").replace(/:\d+$/, "")
        if (host && !LOCAL.test(host)) return c.json({ error: "control tower is localhost-only" }, 403)
        await next()
    })
    const guard = (fn: (c: Context) => Promise<Response> | Response) => async (c: Context) => {
        try { return await fn(c) } catch (e) {
            const msg = e instanceof Error ? e.message : String(e)
            const status = (e as { status?: number }).status
            return c.json({ error: msg, status }, status === 401 ? 401 : 400)
        }
    }
    const body = async (c: Context) => (await c.req.json().catch(() => ({}))) as Record<string, any>

    app.get("/state", (c) => c.json(t.view()))

    app.post("/pipedrive/connect", guard(async (c) => c.json(await t.connectPipedrive(await body(c)))))
    app.post("/pipedrive/disconnect", guard((c) => { t.disconnectPipedrive(); return c.json({ ok: true }) }))
    app.post("/pipedrive/setup", guard(async (c) => c.json({ created: await t.setup(), pipedrive: t.pdView() })))
    app.get("/pipedrive/log", guard((c) => c.json({ log: t.pd?.log ?? [], meter: t.pd?.meter })))
    app.get("/requests", guard(async (c) => c.json(await t.requests(c.req.query("archived") === "1"))))
    app.post("/requests/action", guard(async (c) => {
        const b = await body(c)
        if (!ACTIONS.some((a) => a.key === b.key)) return c.json({ error: "unknown action" }, 400)
        const ids: string[] = Array.isArray(b.ids) ? b.ids.filter((x: unknown) => typeof x === "string") : []
        if (!ids.length || ids.length > 100) return c.json({ error: "choose 1-100 leads" }, 400)
        return c.json({ results: await t.act(b.key as ActionKey, ids, { ownerId: b.ownerId, labelIds: b.labelIds, text: b.text, reason: b.reason }), meter: t.pd?.meter })
    }))

    app.post("/slack/connect", guard(async (c) => c.json(await t.connectSlack(await body(c)))))
    app.post("/slack/disconnect", guard((c) => { t.disconnectSlack(); return c.json({ ok: true }) }))
    app.get("/slack/channels", guard(async (c) => c.json({ channels: await t.channels() })))
    app.post("/slack/join", guard(async (c) => { await t.joinChannel((await body(c)).channel); return c.json({ ok: true }) }))
    app.get("/slack/config", (c) => c.json({ templates: t.s.templates, rules: t.s.rules, fields: fieldSpecs().map((f) => ({ id: f.id, label: f.label })) }))
    app.post("/slack/templates", guard(async (c) => { const b = await body(c); if (!Array.isArray(b.templates)) return c.json({ error: "templates[] required" }, 400); t.setTemplates(b.templates); return c.json({ ok: true }) }))
    app.post("/slack/rules", guard(async (c) => { const b = await body(c); if (!Array.isArray(b.rules)) return c.json({ error: "rules[] required" }, 400); t.setRules(b.rules); return c.json({ ok: true }) }))
    app.post("/slack/default-channel", guard(async (c) => c.json({ rule: await t.setDefaultChannel((await body(c)).channel) })))
    app.post("/slack/preview", guard(async (c) => { const b = await body(c); const tpl = b.template; return c.json(buildMessage(tpl, sampleData(b.track === "senior-living" ? "senior-living" : "invite"))) }))
    app.post("/slack/test", guard(async (c) => { const b = await body(c); return c.json({ delivery: await t.sendTest(b.channel, b.templateId, b.leadId) }) }))
    app.post("/slack/resend", guard(async (c) => { const b = await body(c); return c.json({ delivery: await t.resend(b.leadId, b.channel, b.templateId) }) }))
    app.get("/slack/deliveries", (c) => c.json({ deliveries: t.s.deliveries.map(({ data, ...d }) => d) }))
    app.post("/slack/deliveries/retry", guard(async (c) => c.json({ delivery: await t.retry((await body(c)).id) })))
    app.post("/slack/simulate-click", guard(async (c) => {
        if (!t.slackDemo) return c.json({ error: "simulation is demo-only" }, 400)
        const b = await body(c); await t.simulateClick(b.id, b.action === "tower_archive" ? "tower_archive" : "tower_claim", b.user); return c.json({ ok: true })
    }))
    app.get("/slack/demo-feed", (c) => c.json({ messages: t.slackDemo?.messages ?? [], ephemerals: t.slackDemo?.ephemerals ?? [] }))
    return app
}
