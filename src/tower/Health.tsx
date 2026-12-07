import { useCallback, useEffect, useState } from "react"
import { Chip, t, when } from "./shared.tsx"

type Toasts = { ok: (m: string) => void; err: (e: unknown) => void }
type Explain = { title: string; cause: string; fix: string; retry: string }
type Job = { id: number; kind: string; key: string; attempts: number; lastError?: string; nextAt: number; explain?: Explain }
type Alert = { id: number; key: string; severity: string; message: string; firstAt: number; lastAt: number; count: number; status: string }
const Why = ({ e }: { e?: Explain }) => (e ? <div className="tw-sub"><b>{e.title}.</b> {e.cause} <i>{e.fix}</i></div> : null)

/** One place for "is anything stuck?": open alerts, the dead-letter inbox, and what is waiting to retry. */
export function Health({ onToast, canAct, isAdmin }: { onToast: Toasts; canAct: boolean; isAdmin: boolean }) {
    const [h, setH] = useState<{ alerts: Alert[]; dead: Job[]; pending: Job[]; queue?: { pending: number; dead: number } } | null>(null); const [busy, setBusy] = useState(false)
    const load = useCallback(() => t("/health").then(setH).catch(onToast.err), [])
    useEffect(() => { void load(); const id = setInterval(load, 15_000); return () => clearInterval(id) }, [load])
    const act = async (path: string, body: unknown, ok: string) => { setBusy(true); try { await t(path, body); onToast.ok(ok); await load() } catch (e) { onToast.err(e) } finally { setBusy(false) } }
    if (!h) return <p className="tw-empty">Loading…</p>
    const open = h.alerts.filter((a) => a.status !== "resolved")
    return (
        <div className="tw-panel">
            <div className="tw-row"><h3>Health</h3><Chip kind={open.length || h.dead.length ? "err" : "ok"}>{open.length || h.dead.length ? "needs attention" : "all clear"}</Chip><span className="tw-grow" />{isAdmin && <button className="tw-btn" disabled={busy} onClick={() => void act("/health/run", {}, "Checks ran")}>Run checks now</button>}</div>
            <h4>Alerts</h4>
            {open.length ? <table className="tw-table"><tbody>{open.map((a) => <tr key={a.id}><td><Chip kind={a.severity === "critical" ? "err" : "warn"}>{a.severity}</Chip></td><td>{a.message}<div className="tw-sub">since {when(new Date(a.firstAt).toISOString())} · seen {a.count}×{a.status === "acked" ? " · acknowledged" : ""}</div></td><td>{canAct && a.status === "open" && <button className="tw-btn" onClick={() => void act("/health/ack", { id: a.id }, "Acknowledged")}>Acknowledge</button>}</td></tr>)}</tbody></table> : <p className="tw-sub">No open alerts.</p>}
            <h4>Dead letters ({h.dead.length})</h4>
            <p className="tw-sub">Work that failed permanently or ran out of retries. Fix the cause, then retry; discard only if the work is no longer wanted.</p>
            {h.dead.length ? <table className="tw-table"><tbody>{h.dead.map((j) => <tr key={j.id}><td><b>{j.kind}</b><div className="tw-sub">{j.attempts} attempts</div></td><td>{j.explain ? <Why e={j.explain} /> : j.lastError}<div className="tw-sub">{j.lastError}</div></td><td className="tw-nowrap">{canAct && <button className="tw-btn" disabled={busy} onClick={() => void act("/jobs/retry", { id: j.id }, "Retried")}>Retry</button>}{isAdmin && <button className="tw-btn danger" disabled={busy} onClick={() => confirm("Discard this work for good?") && void act("/jobs/discard", { id: j.id }, "Discarded")}>Discard</button>}</td></tr>)}</tbody></table> : <p className="tw-sub">Nothing dead. </p>}
            <h4>Waiting to retry ({h.pending.length})</h4>
            {h.pending.length ? <table className="tw-table"><tbody>{h.pending.map((j) => <tr key={j.id}><td><b>{j.kind}</b></td><td>{j.attempts ? <><Chip kind="warn">queued</Chip> attempt {j.attempts} · next {when(new Date(j.nextAt).toISOString())}<Why e={j.explain} /></> : "due now"}</td></tr>)}</tbody></table> : <p className="tw-sub">Nothing waiting.</p>}
        </div>
    )
}
