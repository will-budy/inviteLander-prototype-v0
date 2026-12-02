/** Fixed-window limiter. In-memory, so per process: swap for KV/Redis when the API runs on more than one instance. */
export class RateLimiter {
    private hits = new Map<string, { n: number; reset: number }>()
    constructor(private now: () => number = Date.now) {}

    /** true = allowed. */
    hit(key: string, limit: number, windowMs: number): boolean {
        const t = this.now()
        const cur = this.hits.get(key)
        if (!cur || t >= cur.reset) {
            this.hits.set(key, { n: 1, reset: t + windowMs })
            if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (t >= v.reset) this.hits.delete(k)
            return true
        }
        cur.n++
        return cur.n <= limit
    }
}
