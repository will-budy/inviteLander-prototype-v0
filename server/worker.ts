/* Runtime: the background side of the API. Owns the job handlers (request sync, delivery retries), the leader lease
   (only one instance runs the worker and scheduler) and the periodic tick. The request path enqueues a durable
   "request.sync" job and runs it inline once; if the CRM or Slack is down the job stays queued and is retried. */
import type { Db } from "./db/db.ts"
import { JobQueue, Leader, PermanentError, RetryableError, Worker, classifyFailure, type Handler } from "./outbox.ts"
import type { Tower } from "./tower/service.ts"
import { runAction } from "./tower/pipedrive.ts"
import type { Crm, InviteRequest, Notifier, Store } from "./types.ts"

export type SyncKind = "new" | "updated"
export interface Syncer { syncNow(r: InviteRequest, kind: SyncKind, what: string): Promise<InviteRequest> }

const addErr = (r: InviteRequest, e: string) => { if (!(r.errors ??= []).includes(e)) r.errors.push(e) }
const dropErr = (r: InviteRequest, e: string) => { if (r.errors) r.errors = r.errors.filter((x) => x !== e) }

export class Runtime implements Syncer {
    readonly queue: JobQueue; readonly worker: Worker; readonly leader: Leader
    private timer?: ReturnType<typeof setInterval>; private ticking = false
    lastTickAt = 0
    constructor(private o: { db: Db; store: Store; crm: Crm; notifier: Notifier; tower?: Tower; now?: () => number; holder?: string; log?: (m: string, e?: unknown) => void }) {
        const now = o.now ?? (() => Date.now())
        this.queue = o.tower?.queue ?? new JobQueue(o.db, now)
        this.leader = new Leader(o.db, o.holder, now)
        this.worker = new Worker(this.queue, this.handlers(), o.log)
        o.tower?.attachRuntime(this)
    }
    private async notify(r: InviteRequest, kind: SyncKind, what: string, jobKey: string) {
        const { tower, notifier } = this.o
        if (tower?.slackActive()) {
            const out = await tower.onRequest(r, r.crm, kind, jobKey)
            const bad = out.find((x) => x.status === "failed" && x.purpose !== "dm"); if (bad) throw new PermanentError(`slack delivery failed: ${bad.error}`)   // "queued" deliveries retry on their own job
        } else if (kind === "new") await notifier.newRequest(r, r.crm)
        else await notifier.requestUpdated(r, r.crm, what)
    }
    private handlers(): Record<string, Handler> {
        const { store, crm, tower } = this.o
        return {
            "request.sync": async (p, job, q) => {
                const r = await store.get(p.key); if (!r) return
                const steps = new Set<string>(p.steps ?? []); let failed: unknown
                if (!steps.has("crm")) {
                    try { if (r.crm) await crm.updateLead(r.crm, r); else { r.crm = await crm.createLead(r) } steps.add("crm"); dropErr(r, "crm") } catch (e) { addErr(r, "crm"); failed ??= e }
                }
                if (!steps.has("notify")) {
                    try { await this.notify(r, p.kind, p.what, job.key); steps.add("notify"); dropErr(r, "notify") } catch (e) { addErr(r, "notify"); failed ??= e }
                }
                if (r.crm) tower?.lifecycle.ensure(r)   // attach the Pipedrive lead id to the lifecycle row
                q.setPayload(job.id, { ...p, steps: [...steps] }); await store.put(r)
                if (failed) { const c = classifyFailure(failed); throw c.permanent ? new PermanentError(c.label) : new RetryableError(c.label, c.retryAfterMs) }
            },
            "pd.note": async (p) => {   // mirror a lifecycle change onto the Pipedrive lead
                if (!tower?.pd) throw new RetryableError("Pipedrive is not connected")
                try { await runAction(tower.pd, "note", p.leadId, { text: p.text }) } catch (e) { const c = classifyFailure(e); throw c.permanent ? new PermanentError(c.label) : new RetryableError(c.label, c.retryAfterMs) }
            },
            "msg.send": async (p) => { await tower!.lifecycle.deliver(p.id) },
            "delivery.retry": async (p) => {
                const res = await tower!.retryAny(p.id, { inWorker: true }); if (!res || res.status === "sent") return
                if (res.status === "queued") throw new RetryableError(res.error ?? "retry")
                throw new PermanentError(res.error ?? "failed")
            },
        }
    }
    /** Enqueue (idempotent) and run once inline. Failures leave a retryable job behind and are recorded on the request. */
    async syncNow(r: InviteRequest, kind: SyncKind, what: string): Promise<InviteRequest> {
        const { job } = this.queue.enqueue("request.sync", `sync:${r.id}:${kind}:${r.updatedAt}`, { key: r.key, kind, what })
        await this.worker.runJob(job.id)
        return (await this.o.store.get(r.key)) ?? r
    }
    async tick() {
        if (this.ticking) return
        this.ticking = true
        try {
            if (!this.leader.acquire()) return
            this.lastTickAt = Date.now()
            await this.worker.runOnce()
            await this.o.tower?.automation.tick()
            if (this.o.tower) { try { this.o.tower.lifecycle.sweep(); await this.o.tower.privacy.tick() } catch (e) { this.o.log?.("housekeeping failed", e) } }
            await this.o.tower?.health?.tick()
            this.queue.prune()
        } finally { this.ticking = false }
    }
    start(ms = 5_000) { this.stop(); this.timer = setInterval(() => void this.tick().catch((e) => this.o.log?.("tick failed", e)), ms); this.timer.unref?.() }
    stop() { if (this.timer) clearInterval(this.timer); this.timer = undefined; this.leader.release() }
}
