/* Health monitor: probes credentials, scopes, webhook subscriptions, channels, the outbox and the scheduler heartbeat,
   and turns failures into de-duplicated alerts (open -> notified once, re-notified after a cool-down, resolved when the
   check passes again). Alerts are stored in SQLite, shown as a UI banner and sent as a Slack DM to the admin. */
import type { Db } from "./db/db.ts"
import { SlackError } from "./tower/slack.ts"
import { PipedriveError } from "./tower/pipedrive.ts"
import type { Tower } from "./tower/service.ts"
import { esc } from "./tower/messages.ts"

export type Severity = "critical" | "warning" | "info"
export type Alert = { id: number; key: string; severity: Severity; message: string; firstAt: number; lastAt: number; count: number; status: "open" | "resolved" | "acked"; notifiedAt: number }
type Row = { id: number; key: string; severity: Severity; message: string; first_at: number; last_at: number; count: number; status: Alert["status"]; notified_at: number }
const toAlert = (r: Row): Alert => ({ id: r.id, key: r.key, severity: r.severity, message: r.message, firstAt: r.first_at, lastAt: r.last_at, count: r.count, status: r.status, notifiedAt: r.notified_at })
export type CheckResult = { key: string; ok: boolean; severity?: Severity; message: string }
const COOLDOWN_MS = 6 * 3_600_000

export class Health {
    private lastProbe = 0; private lastRun = 0
    constructor(private t: Tower, private db: Db, private now: () => number = () => t.now(), private notifier?: (a: Alert) => Promise<void>) {
        t.health = this
        this.notifier ??= (a) => this.slackNotify(a)
    }
    /* ----- alerts ----- */
    list(status?: Alert["status"]): Alert[] { return this.db.all<Row>(`SELECT * FROM alerts ${status ? "WHERE status = ?" : ""} ORDER BY (status = 'open') DESC, last_at DESC LIMIT 200`, ...(status ? [status] : [])).map(toAlert) }
    open() { return this.list("open") }
    async raise(key: string, severity: Severity, message: string) {
        const t = this.now(), cur = this.db.get<Row>("SELECT * FROM alerts WHERE key = ?", key)
        if (!cur) this.db.run("INSERT INTO alerts (key, severity, message, first_at, last_at) VALUES (?, ?, ?, ?, ?)", key, severity, message, t, t)
        else if (cur.status === "resolved") this.db.run("UPDATE alerts SET status = 'open', severity = ?, message = ?, first_at = ?, last_at = ?, count = 1, notified_at = 0 WHERE key = ?", severity, message, t, t, key)
        else this.db.run("UPDATE alerts SET severity = ?, message = ?, last_at = ?, count = count + 1 WHERE key = ?", severity, message, t, key)
        const a = toAlert(this.db.get<Row>("SELECT * FROM alerts WHERE key = ?", key)!)
        if (a.status === "open" && severity !== "info" && (a.notifiedAt === 0 || t - a.notifiedAt >= COOLDOWN_MS)) {
            this.db.run("UPDATE alerts SET notified_at = ? WHERE key = ?", t, key)
            try { await this.notifier!(a) } catch { /* a failed notification must not break the monitor; the banner still shows */ }
        }
    }
    resolve(key: string) { this.db.run("UPDATE alerts SET status = 'resolved' WHERE key = ? AND status != 'resolved'", key) }
    ack(id: number) { this.db.run("UPDATE alerts SET status = 'acked' WHERE id = ? AND status = 'open'", id) }
    private async slackNotify(a: Alert) {
        const t = this.t; if (!t.slack) return
        const target = t.s.auto?.alerts?.target ? (await t.automation.resolveTarget(t.s.auto.alerts.target)).slackId : undefined
        const owner = target ?? (t.automation.defaultOwner().id != null ? await t.automation.slackIdFor(t.automation.defaultOwner().id!) : undefined); if (!owner) return
        await t.slack.post(owner, `${a.severity === "critical" ? "🚨" : "⚠️"} ${a.message}`, [{ type: "section", text: { type: "mrkdwn", text: `${a.severity === "critical" ? "🚨" : "⚠️"} *Control tower alert* (${esc(a.key)})\n${esc(a.message)}` } }, { type: "context", elements: [{ type: "mrkdwn", text: "Open the control tower → Health for details. Repeats at most every 6 hours." }] }])
    }

    /* ----- checks ----- */
    heartbeat() { this.db.kvSet("heartbeat", this.now()); }
    heartbeatAge(): number | undefined { const h = this.db.kvGet<number>("heartbeat"); return h === undefined ? undefined : this.now() - h }
    async runChecks(o: { probes?: boolean } = {}): Promise<CheckResult[]> {
        const t = this.t, out: CheckResult[] = [], add = (key: string, ok: boolean, message: string, severity: Severity = "warning") => out.push({ key, ok, severity, message })
        // local, free
        const q = t.queue.stats()
        add("outbox.dead", q.dead === 0, `${q.dead} job(s) gave up after repeated failures. Open Health → Dead letters to retry or discard.`, "warning")
        add("outbox.lag", q.oldestPendingAgeMs < 15 * 60_000, `The oldest queued job is ${Math.round(q.oldestPendingAgeMs / 60_000)} min old; the worker may be stalled.`, "critical")
        const hb = this.heartbeatAge(); add("scheduler.heartbeat", hb === undefined || hb < 3 * 60_000, `The scheduler has not ticked for ${hb === undefined ? "?" : Math.round(hb / 60_000)} min. Reminders, digests and retries are paused.`, "critical")
        const sock = t.socketStatus, wantSocket = !!t.s.slack?.appToken && !t.slackDemo
        add("socket", !wantSocket || sock === "connected", `Slack buttons are offline (Socket Mode ${sock}${t.socket?.lastError ? `: ${t.socket.lastError}` : ""}). Claim/Snooze clicks will not work.`, "warning")
        // remote probes: credentials and configuration, at most hourly
        if (o.probes !== false) {
            if (t.pd) try { await t.pd.call("GET", "/api/v1/users/me"); add("pd.token", true, "Pipedrive token ok") } catch (e) { add("pd.token", false, e instanceof PipedriveError && [401, 403].includes(e.status) ? `Pipedrive rejected the token (${e.status}). Reconnect Pipedrive with a valid token.` : `Pipedrive is unreachable: ${e instanceof Error ? e.message : e}`, e instanceof PipedriveError && [401, 403].includes(e.status) ? "critical" : "warning") }
            if (t.slack) {
                try { await t.slack.authTest(); add("slack.token", true, "Slack token ok") } catch (e) { add("slack.token", false, e instanceof SlackError && ["invalid_auth", "token_revoked", "account_inactive", "token_expired"].includes(e.code) ? `Slack rejected the bot token (${e.code}). Reinstall the app and reconnect.` : `Slack is unreachable: ${e instanceof Error ? e.message : e}`, e instanceof SlackError ? "critical" : "warning") }
                const me = t.pdMe?.email
                if (me) try { await t.slack.lookupByEmail(me); add("slack.scope.email", true, "users:read.email ok") } catch (e) { add("slack.scope.email", !(e instanceof SlackError && e.code === "missing_scope"), "Slack scope users:read.email is missing: Claim and owner matching cannot identify people. Add the scope and reinstall.", "warning") }
                for (const rule of t.s.rules.filter((r) => r.enabled)) {
                    if (/^D|^U/.test(rule.channel)) continue
                    try {
                        const ch = (await t.slack.api<{ channel: { is_archived?: boolean; is_member?: boolean; is_private?: boolean } }>("conversations.info", { channel: rule.channel })).channel
                        add(`channel.${rule.id}`, !ch.is_archived && !(ch.is_private && ch.is_member === false), ch.is_archived ? `Channel #${rule.channelName} is archived; rule “${rule.name}” cannot post.` : `The bot was removed from private channel #${rule.channelName}; rule “${rule.name}” cannot post.`, "critical")
                    } catch (e) { add(`channel.${rule.id}`, !(e instanceof SlackError && e.code === "channel_not_found"), `Channel for rule “${rule.name}” no longer exists or is invisible to the bot.`, "critical") }
                }
            }
            const w = t.s.auto?.events.webhook
            if (t.pd && !t.pdDemo && w?.enabled && w.ids.length) try {
                const live = new Set(((await t.pd.call<any[]>("GET", "/api/v1/webhooks")).data ?? []).map((x) => x.id)), gone = w.ids.filter((id) => !live.has(id))
                add("webhook.subs", gone.length === 0, `Pipedrive no longer has webhook subscription(s) ${gone.join(", ")} (it deletes webhooks after three failing days). Register again.`, "critical")
            } catch { /* the pd.token check reports connectivity */ }
            this.lastProbe = this.now()
        }
        return out
    }
    /** Run checks, then raise/resolve alerts. Probes run at most hourly unless forced. */
    async tick(o: { force?: boolean } = {}): Promise<CheckResult[]> {
        this.heartbeat()
        if (!o.force && this.now() - this.lastRun < 60_000) return []
        this.lastRun = this.now()
        const probes = o.force || this.now() - this.lastProbe >= 3_600_000
        const res = await this.runChecks({ probes })
        for (const c of res) { if (c.ok) this.resolve(c.key); else await this.raise(c.key, c.severity ?? "warning", c.message) }
        return res
    }
    status() { const open = this.open(); return { ok: !open.some((a) => a.severity === "critical"), open, queue: this.t.queue.stats(), heartbeatAgeMs: this.heartbeatAge() } }
}
