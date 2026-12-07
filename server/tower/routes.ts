/* Control-tower API. Holds third-party credentials and can write to Pipedrive/Slack, so it is localhost-only:
   requests whose Host is not a loopback name are refused, and it can be turned off with TOWER=off. */
import { Hono, type Context } from "hono"
import { ACTIONS, fieldSpecs, type ActionKey } from "./pipedrive.ts"
import type { Tower } from "./service.ts"
import { buildMessage, sampleData } from "./messages.ts"
import { isState } from "./lifecycle.ts"
import { ValidationService } from "../validation/service.ts"

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/
export function towerRoutes(t: Tower, o: { loopbackOnly?: boolean } = {}) {
    const app = new Hono()
    app.use("*", async (c, next) => {
        if (o.loopbackOnly === false) return next()   // authenticated deployment: the session guard (server/auth.ts) protects these routes instead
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
    const who = (c: Context) => (c.get("principal" as never) as { email?: string } | undefined)?.email ?? "local"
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
        return c.json({ results: await t.act(b.key as ActionKey, ids, { ownerId: b.ownerId, labelIds: b.labelIds, text: b.text, reason: b.reason }, who(c)), meter: t.pd?.meter })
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
    app.post("/slack/deliveries/retry", guard(async (c) => c.json({ delivery: await t.retryAny((await body(c)).id) })))
    app.post("/slack/simulate-click", guard(async (c) => {
        if (!t.slackDemo) return c.json({ error: "simulation is demo-only" }, 400)
        const b = await body(c); await t.simulateClick(b.id, b.action === "tower_archive" ? "tower_archive" : "tower_claim", b.user); return c.json({ ok: true })
    }))
    app.get("/slack/demo-feed", (c) => c.json({ messages: t.slackDemo?.messages ?? [], ephemerals: t.slackDemo?.ephemerals ?? [] }))

    /* ---------- Slack automation: routing, repeats, reminders, digest, Pipedrive events ---------- */
    const A = t.automation
    app.get("/automation", guard(async (c) => c.json({ auto: { ...t.s.auto, poll: undefined, queue: t.s.auto!.queue.length, remind: undefined, claims: undefined, people: undefined, ownership: { ...t.s.auto!.ownership, assigned: undefined, last: undefined } }, tracked: A.tracked(), events: A.eventLog, defaultOwner: A.defaultOwner(), rules: t.s.rules, escalation: t.slack ? await A.resolveTarget(t.s.auto!.reminders.escalation.target) : undefined })))
    app.post("/automation/settings", guard(async (c) => c.json({ auto: A.applySettings(await body(c)) })))
    app.post("/automation/ownership/test", guard(async (c) => { // explain who a hypothetical new lead would go to; changes nothing
        const b = await body(c), answers: Record<string, unknown> = {}
        for (const [k, v] of Object.entries((b.answers ?? {}) as Record<string, unknown>)) answers[k] = [v]
        const p = await t.ownership.explain({ track: b.track === "senior-living" ? "senior-living" : "invite", verified: b.verified !== false, answers })
        return c.json({ ownerId: p.ownerId, owner: p.ownerId != null ? t.users.find((u) => u.id === p.ownerId)?.name : undefined, steps: p.steps })
    }))
    app.get("/automation/dry-run", guard(async (c) => c.json(await A.dryRun(c.req.query("lead") || undefined))))
    app.get("/automation/readiness", guard(async (c) => c.json({ items: await A.readiness() })))
    app.post("/automation/webhook/check", guard(async (c) => c.json(await A.webhookCheck(String((await body(c)).url ?? "")))))
    app.get("/automation/people", guard(async (c) => c.json({ people: await A.people(), slackUsers: (await A.listSlackUsers()).filter((u) => !u.deleted && !u.is_bot).map((u) => ({ id: u.id, name: u.real_name || u.name, email: u.profile?.email })) })))
    app.post("/automation/people/override", guard(async (c) => { const b = await body(c); A.setOverride(Number(b.pdUserId), String(b.slackId ?? "")); return c.json({ ok: true }) }))
    app.post("/automation/reminders/run", guard(async (c) => c.json({ sent: (await A.remindTick(true)).length, tracked: A.tracked() })))
    app.get("/automation/digest/preview", guard(async (c) => c.json(await A.digestRun({ preview: true }))))
    app.post("/automation/digest/send", guard(async (c) => { const r = await A.digestRun({ force: true }); return c.json({ delivery: r.delivery ? { ...r.delivery, data: undefined } : undefined, text: r.text }) }))
    app.post("/automation/poll", guard(async (c) => { const b = await body(c); if (b.reset) A.resetPolling(); return c.json(await A.poll({ force: true })) }))
    app.post("/automation/events/inject", guard(async (c) => { // demo/testing: push a normalized event through the same dispatcher
        if (!t.pdDemo) return c.json({ error: "injection is demo-only" }, 400)
        const b = await body(c); return c.json({ delivered: (await A.onEvent({ id: `inject:${crypto.randomUUID()}`, source: "poll", kind: b.kind, entity: b.entity ?? "lead", entityId: b.entityId ?? 1, title: String(b.title ?? "Injected event"), ownerId: b.ownerId ?? null, changes: b.changes ?? [], at: new Date().toISOString() })).length })
    }))
    app.get("/automation/webhook", guard(async (c) => c.json({ webhook: { ...t.s.auto!.events.webhook, password: undefined, hasPassword: !!t.s.auto!.events.webhook.password }, remote: t.pd && !t.pdDemo ? await A.webhookList() : [] })))
    app.post("/automation/webhook/create", guard(async (c) => c.json(await A.webhookCreate(String((await body(c)).url ?? "")))))
    app.post("/automation/webhook/delete", guard(async (c) => { await A.webhookDelete(); return c.json({ ok: true }) }))

    /* ---------- health, alerts, dead letters ---------- */
    app.get("/health", guard(async (c) => c.json({ ...(t.health ? t.health.status() : { ok: true, open: [], queue: t.queue.stats() }), alerts: t.health?.list() ?? [], dead: t.queue.list("dead", 100), pending: t.queue.list("pending", 50) })))
    app.post("/health/run", guard(async (c) => { if (!t.health) return c.json({ error: "health monitor is not running" }, 400); const checks = await t.health.tick({ force: true }); return c.json({ checks, status: t.health.status() }) }))
    app.post("/health/ack", guard(async (c) => { t.health?.ack(Number((await body(c)).id)); return c.json({ ok: true }) }))
    app.post("/jobs/retry", guard(async (c) => { t.queue.requeue(Number((await body(c)).id)); await t.runtime?.worker.runOnce(); return c.json({ ok: true }) }))
    app.post("/jobs/discard", guard(async (c) => { t.queue.discard(Number((await body(c)).id)); return c.json({ ok: true }) }))

    /* ---------- lifecycle, privacy ---------- */
    app.post("/lifecycle/transition", guard(async (c) => { const b = await body(c); if (!isState(b.state)) return c.json({ error: "unknown state" }, 400); return c.json({ lifecycle: t.lifecycle.transition(String(b.leadId), b.state, { actor: who(c), note: typeof b.note === "string" ? b.note.slice(0, 300) : undefined }) }) }))
    app.post("/lifecycle/send-invite", guard(async (c) => { const b = await body(c); const m = await t.lifecycle.sendInvite(String(b.leadId), { actor: who(c), text: typeof b.text === "string" ? b.text : undefined }); return c.json({ message: { id: m.id, status: m.status, to: m.to_addr.replace(/\d(?=\d{2})/g, "•"), error: (m as { error?: string }).error } }) }))
    app.post("/privacy/erase", guard(async (c) => {
        const b = await body(c), q = { email: typeof b.email === "string" ? b.email : undefined, phone: typeof b.phone === "string" ? b.phone : undefined }
        if (b.dryRun === false && b.confirm !== "ERASE") return c.json({ error: 'To erase for real, send confirm: "ERASE". Run a dry run first to see what goes.' }, 400)
        return c.json(await t.privacy.erase(q, { dryRun: b.dryRun !== false, actor: who(c) }))
    }))
    app.post("/privacy/purge", guard(async (c) => { const b = await body(c), days = Number(b.days ?? t.s.auto?.privacy.retentionDays); if (!Number.isFinite(days) || days < 1) return c.json({ error: "days (>= 1) required, or set a retention period first" }, 400); if (b.dryRun === false && b.confirm !== "PURGE") return c.json({ error: 'confirm: "PURGE" required' }, 400); return c.json(await t.privacy.purge(days, { dryRun: b.dryRun !== false })) }))

    /* ---------- validation testing suite ---------- */
    const v = new ValidationService(t, t.stateFile ? t.stateFile.replace(/tower\.json$/, "validation-runs.json") : undefined)
    const vnum = (x: string | undefined) => (x ? Number(x) : undefined)
    app.get("/validation/state", (c) => c.json(v.state()))
    app.get("/validation/catalog", (c) => c.json(v.catalog()))
    app.get("/validation/capabilities", (c) => c.json({ capabilities: v.capabilities() }))
    app.get("/validation/compare", (c) => c.json(v.compare()))
    app.post("/validation/env", guard(async (c) => { const b = await body(c); t.envTag = b.env === "sandbox" ? "sandbox" : "production"; return c.json(v.state()) }))
    app.post("/validation/run", guard(async (c) => { const b = await body(c); return c.json({ run: await v.run({ tier: b.tier === "live" ? "live" : "offline", stages: Array.isArray(b.stages) ? b.stages.map(Number) : undefined, checks: Array.isArray(b.checks) ? b.checks.map(String) : undefined, slackChannel: b.slackChannel || undefined, confirm: b.confirm, manualWaitMs: b.manualWaitMs }) }) }))
    app.post("/validation/stop", (c) => { v.stop(); return c.json({ ok: true }) })
    app.get("/validation/runs/:id", (c) => { const r = v.get(c.req.param("id")); return r ? c.json({ run: r }) : c.json({ error: "no such run" }, 404) })
    app.get("/validation/current", (c) => c.json({ run: v.current ?? null }))
    app.get("/validation/calls", (c) => c.json({ calls: v.calls({ runId: c.req.query("runId"), integration: c.req.query("integration"), checkId: c.req.query("checkId"), status: c.req.query("status") as any, since: vnum(c.req.query("since")), limit: vnum(c.req.query("limit")) }), lastSeq: t.recorder.lastSeq }))
    app.get("/validation/export", guard((c) => {
        const f = c.req.query("format") === "json" ? "json" : c.req.query("format") === "curl" ? "curl" : "md"
        const out = v.export(f, { runId: c.req.query("runId"), mask: c.req.query("mask") !== "0", onlyFailures: c.req.query("failures") === "1" })
        return c.body(out.body, 200, { "content-type": out.type + "; charset=utf-8" })
    }))
    app.post("/validation/fixtures/promote", guard(async (c) => c.json(v.promote((await body(c)).callId))))
    app.post("/validation/sweep", guard(async (c) => { const b = await body(c); return c.json(await v.sweep({ dryRun: b.dryRun !== false, confirm: b.confirm })) }))
    return app
}
