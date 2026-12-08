/* Client IP for rate limits, captcha and audit. X-Forwarded-For is client-controlled, so it is ignored unless the operator
   says how many trusted proxies sit in front (TRUST_PROXY=n). With n proxies the real client is the n-th entry from the RIGHT:
   everything to its left could have been written by the client. TRUST_PROXY=0 (default) uses the socket address. */
import type { Context } from "hono"
import { getConnInfo } from "@hono/node-server/conninfo"

export function clientIp(c: Context, trustProxy = 0): string {
    if (trustProxy > 0) {
        const hops = (c.req.header("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean)
        const at = hops[hops.length - trustProxy]
        if (at) return at
    }
    try { return getConnInfo(c).remote.address || "local" } catch { return "local" }   // no socket (in-process tests)
}
export const trustProxyFrom = (v: string | undefined): number => { const n = Number(v ?? 0); if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error("TRUST_PROXY must be a whole number of proxy hops (0-10)"); return n }
