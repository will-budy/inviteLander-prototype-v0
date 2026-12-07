/* Durable outbox: jobs in SQLite, leased by a single worker, retried with exponential backoff and jitter (honouring
   Retry-After), dead-lettered after MAX_ATTEMPTS. Delivery is at-least-once: Slack cannot de-duplicate, so handlers
   dedupe on their own idempotency data (job key, delivery jobKey) and a rare duplicate after a crash is accepted. */
import { PipedriveError } from "./tower/pipedrive.ts"
import { SlackError } from "./tower/slack.ts"
import type { Db } from "./db/db.ts"
import { metrics } from "./metrics.ts"

export const MAX_ATTEMPTS = 8
export type Job = { id: number; kind: string; key: string; payload: any; status: "pending" | "done" | "dead"; attempts: number; nextAt: number; leaseUntil: number; lastError?: string; createdAt: number; updatedAt: number }
type Row = { id: number; kind: string; key: string; payload: string; status: Job["status"]; attempts: number; next_at: number; lease_until: number; last_error: string | null; created_at: number; updated_at: number }
const toJob = (r: Row): Job => ({ id: r.id, kind: r.kind, key: r.key, payload: JSON.parse(r.payload), status: r.status, attempts: r.attempts, nextAt: r.next_at, leaseUntil: r.lease_until, lastError: r.last_error ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at })

export class RetryableError extends Error { constructor(msg: string, public retryAfterMs?: number) { super(msg) } }
export class PermanentError extends Error {}
/** Decide whether a failure is worth retrying. Auth, scope, missing-channel and 4xx validation errors will not fix themselves. */
export function classifyFailure(e: unknown): { permanent: boolean; retryAfterMs?: number; label: string } {
    if (e instanceof RetryableError) return { permanent: false, retryAfterMs: e.retryAfterMs, label: e.message }
    if (e instanceof PermanentError) return { permanent: true, label: e.message }
    if (e instanceof SlackError) {
        if (["ratelimited"].includes(e.code)) return { permanent: false, retryAfterMs: (e.retryAfter ?? 1) * 1000, label: e.code }
        if (["internal_error", "service_unavailable", "fatal_error", "request_timeout", "accesslimited"].includes(e.code)) return { permanent: false, label: e.code }
        return { permanent: true, label: e.code }
    }
    if (e instanceof PipedriveError) {
        if (e.status === 429) return { permanent: false, retryAfterMs: 10_000, label: "rate limited" }
        if (e.status >= 500) return { permanent: false, label: `pipedrive ${e.status}` }
        return { permanent: true, label: `pipedrive ${e.status}` }
    }
    return { permanent: false, label: e instanceof Error ? e.message : String(e) }   // network loss and unknown errors: retry
}
export const isRetryable = (e: unknown) => !classifyFailure(e).permanent
export const backoffMs = (attempts: number, rand = Math.random) => Math.round(Math.min(15 * 60_000, 5_000 * 2 ** Math.max(0, attempts - 1)) * (0.8 + rand() * 0.4))

export class JobQueue {
    constructor(private db: Db, private now: () => number = Date.now, private rand: () => number = Math.random) {}
    /** Idempotent on `key`: enqueueing an existing key returns the existing job untouched. */
    enqueue(kind: string, key: string, payload: unknown, at = this.now()): { job: Job; created: boolean } {
        const t = this.now(), r = this.db.run("INSERT OR IGNORE INTO jobs (kind, key, payload, next_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", kind, key, JSON.stringify(payload), at, t, t)
        return { job: this.byKey(key)!, created: Number(r.changes) > 0 }
    }
    byKey(key: string) { const r = this.db.get<Row>("SELECT * FROM jobs WHERE key = ?", key); return r ? toJob(r) : undefined }
    byId(id: number) { const r = this.db.get<Row>("SELECT * FROM jobs WHERE id = ?", id); return r ? toJob(r) : undefined }
    /** Due, unleased pending jobs, oldest first; marks them leased so a second worker skips them until the lease expires. */
    lease(limit = 10, leaseMs = 60_000): Job[] {
        const t = this.now()
        return this.db.tx(() => {
            const rows = this.db.all<Row>("SELECT * FROM jobs WHERE status = 'pending' AND next_at <= ? AND lease_until <= ? ORDER BY next_at, id LIMIT ?", t, t, limit)
            for (const r of rows) this.db.run("UPDATE jobs SET lease_until = ?, updated_at = ? WHERE id = ?", t + leaseMs, t, r.id)
            return rows.map(toJob)
        })
    }
    leaseOne(id: number, leaseMs = 60_000): Job | undefined {
        const t = this.now(); const r = this.db.tx(() => { const row = this.db.get<Row>("SELECT * FROM jobs WHERE id = ? AND status = 'pending' AND lease_until <= ?", id, t); if (row) this.db.run("UPDATE jobs SET lease_until = ?, updated_at = ? WHERE id = ?", t + leaseMs, t, id); return row })
        return r ? toJob(r) : undefined
    }
    setPayload(id: number, payload: unknown) { this.db.run("UPDATE jobs SET payload = ?, updated_at = ? WHERE id = ?", JSON.stringify(payload), this.now(), id) }
    complete(id: number) { this.db.run("UPDATE jobs SET status = 'done', lease_until = 0, last_error = NULL, updated_at = ? WHERE id = ?", this.now(), id) }
    fail(id: number, err: unknown): "retry" | "dead" {
        const j = this.byId(id)!, c = classifyFailure(err), attempts = j.attempts + 1, t = this.now()
        if (c.permanent || attempts >= MAX_ATTEMPTS) { this.db.run("UPDATE jobs SET status = 'dead', attempts = ?, lease_until = 0, last_error = ?, updated_at = ? WHERE id = ?", attempts, c.label, t, id); return "dead" }
        const wait = Math.max(c.retryAfterMs ?? 0, backoffMs(attempts, this.rand))
        this.db.run("UPDATE jobs SET attempts = ?, next_at = ?, lease_until = 0, last_error = ?, updated_at = ? WHERE id = ?", attempts, t + wait, c.label, t, id); return "retry"
    }
    /** Manual retry of a dead (or pending) job: due now, attempts reset. */
    requeue(id: number) { const t = this.now(); this.db.run("UPDATE jobs SET status = 'pending', attempts = 0, next_at = ?, lease_until = 0, updated_at = ? WHERE id = ?", t, t, id) }
    discard(id: number) { this.db.run("UPDATE jobs SET status = 'done', last_error = 'discarded', lease_until = 0, updated_at = ? WHERE id = ?", this.now(), id) }
    list(status?: Job["status"], limit = 100): Job[] { return this.db.all<Row>(`SELECT * FROM jobs ${status ? "WHERE status = ?" : ""} ORDER BY id DESC LIMIT ${Math.min(500, limit)}`, ...(status ? [status] : [])).map(toJob) }
    stats() {
        const t = this.now(), c = (s: string) => this.db.get<{ n: number }>("SELECT COUNT(*) n FROM jobs WHERE status = ?", s)!.n
        const oldest = this.db.get<{ m: number | null }>("SELECT MIN(created_at) m FROM jobs WHERE status = 'pending'")!.m
        return { pending: c("pending"), dead: c("dead"), done: c("done"), oldestPendingAgeMs: oldest ? t - oldest : 0 }
    }
    prune(keepDoneMs = 7 * 86_400_000) { this.db.run("DELETE FROM jobs WHERE status = 'done' AND updated_at < ?", this.now() - keepDoneMs) }
}

/** Single leader among instances sharing the database: the holder renews before `until`; others take over after it lapses. */
export class Leader {
    constructor(private db: Db, readonly holder: string = crypto.randomUUID(), private now: () => number = Date.now, private ttlMs = 30_000, private name = "scheduler") {}
    acquire(): boolean {
        const t = this.now()
        return this.db.tx(() => {
            const cur = this.db.get<{ holder: string; until: number }>("SELECT holder, until FROM lease WHERE name = ?", this.name)
            if (cur && cur.holder !== this.holder && cur.until > t) return false
            this.db.run("INSERT INTO lease (name, holder, until) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET holder = excluded.holder, until = excluded.until", this.name, this.holder, t + this.ttlMs); return true
        })
    }
    release() { this.db.run("DELETE FROM lease WHERE name = ? AND holder = ?", this.name, this.holder) }
    current() { return this.db.get<{ holder: string; until: number }>("SELECT holder, until FROM lease WHERE name = ?", this.name) }
}

export type Handler = (payload: any, job: Job, q: JobQueue) => Promise<void>
export class Worker {
    constructor(readonly queue: JobQueue, private handlers: Record<string, Handler>, private log: (m: string, extra?: unknown) => void = () => undefined) {}
    private async exec(job: Job): Promise<"done" | "retry" | "dead"> {
        const h = this.handlers[job.kind]
        if (!h) { this.queue.fail(job.id, new PermanentError(`no handler for ${job.kind}`)); return "dead" }
        try { await h(job.payload, job, this.queue); this.queue.complete(job.id); metrics.inc("jobs_total", { kind: job.kind, result: "done" }); return "done" }
        catch (e) { const r = this.queue.fail(job.id, e); metrics.inc("jobs_total", { kind: job.kind, result: r }); this.log(`job ${job.kind} ${job.key} ${r}`, e instanceof Error ? e.message : e); return r }
    }
    /** Run one specific job now (used inline on the request path); false when it is not due/leasable. */
    async runJob(id: number): Promise<"done" | "retry" | "dead" | "skipped"> { const j = this.queue.leaseOne(id); return j ? this.exec(j) : "skipped" }
    async runOnce(limit = 20): Promise<{ ran: number; done: number; retry: number; dead: number }> {
        const out = { ran: 0, done: 0, retry: 0, dead: 0 }
        for (const j of this.queue.lease(limit)) { out.ran++; out[await this.exec(j)]++ }
        return out
    }
}
