/* Offline checks for the platform layer (stage 12): durable state across a restart, outbox retry/dead-letter/dedupe/crash
   recovery, leader lease handover, secret/PII redaction, signed OAuth state and Slack request signatures. These run on a
   temp SQLite file and pure functions; nothing here has touched a live Slack or Pipedrive. */
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { redactDeep } from "../auth.ts"
import { Db } from "../db/db.ts"
import { signState, slackSignature, verifyState, verifySlackSignature } from "../oauth.ts"
import { JobQueue, Leader as Lease } from "../outbox.ts"
import type { CheckDef } from "./suite.ts"

const must = (c: unknown, m: string) => { if (!c) throw new Error(m) }

export const PLATFORM_CHECKS: CheckDef[] = [
    { id: "plat.durable", stage: 12, integration: "app", feature: "Persistence", title: "State survives a restart; jobs survive a crash", ref: "server/db, server/outbox", only: "offline", run: async (_env, step) => {
        const dir = mkdtempSync(join(tmpdir(), "vt-")); const path = join(dir, "t.db")
        try {
            let now = 1_000_000; const a = new Db(path); const q = new JobQueue(a, () => now, () => 0.5)
            a.kvSet("probe", { n: 1 }); const j = q.enqueue("ghost", "k1", { x: 1 }).job; q.lease(5, 1000); a.raw.close()
            const b = new Db(path); const q2 = new JobQueue(b, () => now, () => 0.5)
            await step("kv", "Settings written before the restart are read after it", async () => { must(JSON.stringify(b.kvGet("probe")) === '{"n":1}', "kv lost"); return `schema v${b.version}` })
            await step("crash", "A job leased by a crashed process is picked up again once the lease expires", async () => { must(q2.lease(5).length === 0, "leased job handed out early"); now += 2000; const got = q2.lease(5); must(got.length === 1 && got[0]!.id === j.id, "job not recovered"); return "recovered" })
            await step("dedupe", "The same key never enqueues twice", async () => { must(!q2.enqueue("ghost", "k1", {}).created, "duplicate created") })
            await step("dead", "Repeated failure ends in the dead-letter state and can be requeued", async () => {
                let r: string = "retry"; for (let i = 0; i < 12 && r !== "dead"; i++) { r = q2.fail(j.id, new Error("boom")); now += 24 * 3_600_000 }
                must(r === "dead" && q2.stats().dead === 1, "never dead"); q2.requeue(j.id); must(q2.stats().dead === 0, "requeue failed")
            })
            await step("lease", "Only one process holds the leader lease; it is handed over after expiry or release", async () => {
                const l1 = new Lease(b, "A", () => now, 1000), l2 = new Lease(b, "B", () => now, 1000)
                must(l1.acquire() && !l2.acquire(), "two leaders"); now += 1500; must(l2.acquire(), "no handover after expiry"); l2.release(); must(l1.acquire(), "no handover after release")
            })
            b.raw.close()
        } finally { rmSync(dir, { recursive: true, force: true }) }
    } },
    { id: "plat.secrets", stage: 12, integration: "app", feature: "Security", title: "Secrets and personal data are redacted; signed state and Slack signatures reject tampering", ref: "server/auth.ts, server/oauth.ts", only: "offline", run: async (_env, step) => {
        await step("redact", "Audit/log redaction masks tokens and replaces email/phone with a hash tag", async () => {
            const o = JSON.stringify(redactDeep({ botToken: "xoxb-123-abc", note: "see xoxb-999-zzz", email: "ada@x.co", nested: { apiKey: "k", phone: "415" } }))
            must(!/xoxb-|ada@|"k"|415/.test(o), `leak: ${o}`); return "clean"
        })
        await step("state", "OAuth state is bound to user and kind, expires, and rejects tampering", async () => {
            const t = 5_000_000, s = signState("sec", "slack", 7, t)
            must(verifyState("sec", s, "slack", 7, t + 1000), "valid state rejected"); must(!verifyState("sec", s, "slack", 8, t), "other user accepted"); must(!verifyState("sec", s, "pipedrive", 7, t), "other kind accepted")
            must(!verifyState("sec", s, "slack", 7, t + 11 * 60_000), "expired accepted"); must(!verifyState("other", s, "slack", 7, t), "wrong secret accepted"); must(!verifyState("sec", s.slice(0, -2) + "xx", "slack", 7, t), "tampered accepted")
        })
        await step("sig", "Slack request signature: valid passes; bad body, stale timestamp and missing secret fail", async () => {
            const now = 1_800_000_000_000, ts = String(now / 1000), body = "payload=%7B%7D", sig = slackSignature("s3", ts, body)
            must(verifySlackSignature("s3", ts, sig, body, now).ok, "valid rejected"); must(!verifySlackSignature("s3", ts, sig, body + "x", now).ok, "tampered body accepted")
            must(!verifySlackSignature("s3", ts, sig, body, now + 6 * 60_000).ok, "stale accepted"); must(!verifySlackSignature(undefined, ts, sig, body, now).ok, "no secret accepted")
        })
    } },
]
