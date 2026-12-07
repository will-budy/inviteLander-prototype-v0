import { useCallback, useEffect, useState } from "react"
import { SlackBlocks } from "./Slack.tsx"
import { Chip, t, when } from "./shared.tsx"

type Toasts = { ok: (m: string) => void; err: (e: unknown) => void }
type Change = { path: string; from: unknown; to: unknown }
type Ready = { id: string; label: string; status: "ok" | "warn" | "fail" | "info"; detail: string; fix?: string }
const PREVIEWS: [string, string][] = [["new-request", "New request post"], ["dm", "Owner DM"], ["reminder", "Reminder"], ["escalation", "Escalation"], ["event", "Pipedrive event"], ["digest", "Digest"]]
const show = (v: unknown) => (v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v))
/** Turn a duration in minutes into words, e.g. 1440 -> "1 day"; used so nobody has to think in minutes. */
export const human = (m: number) => (m % 1440 === 0 ? `${m / 1440} day${m === 1440 ? "" : "s"}` : m % 60 === 0 ? `${m / 60} hour${m === 60 ? "" : "s"}` : `${m} min`)
const nice = (c: Change) => {
    const p = c.path.replace(/\.afterMin$/, ""), isMin = /afterMin|snoozeMin|Min$/.test(c.path) && typeof c.to === "number"
    return { path: p.replace(/\./g, " › "), from: isMin && typeof c.from === "number" ? human(c.from) : show(c.from), to: isMin ? human(c.to as number) : show(c.to) }
}

/** Setup guide, presets → reviewable draft → publish, history with undo, and previews of every Slack message the tower sends. */
export function ConfigPanel({ onToast, isAdmin, refresh }: { onToast: Toasts; isAdmin: boolean; refresh: () => void }) {
    const [ready, setReady] = useState<Ready[]>([]); const [presets, setPresets] = useState<{ id: string; name: string; description: string }[]>([]); const [draft, setDraft] = useState<{ draft: boolean; preset?: string; by?: string; changes: Change[] }>({ draft: false, changes: [] })
    const [versions, setVersions] = useState<{ id: number; at: string; actor: string; kind: string }[]>([]); const [kind, setKind] = useState("new-request"); const [prev, setPrev] = useState<{ text: string; blocks: any[] } | null>(null); const [busy, setBusy] = useState(false); const [blockers, setBlockers] = useState<{ label: string; fix?: string }[]>([])
    const load = useCallback(() => { t("/automation/readiness").then((r) => setReady(r.items)).catch(() => undefined); t("/config/presets").then((r) => setPresets(r.presets)); t("/config/draft").then(setDraft); t("/config/versions").then((r) => setVersions(r.versions)) }, [])
    useEffect(load, [load])
    useEffect(() => { setPrev(null); t("/config/preview", { kind }).then(setPrev).catch(() => setPrev(null)) }, [kind])
    const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setBlockers([]); try { await fn(); onToast.ok(ok); load(); refresh() } catch (e: any) { onToast.err(e); if (e?.message?.startsWith("Fix these")) t("/automation/readiness").then((r) => setBlockers(r.items.filter((x: Ready) => x.status === "fail"))) } finally { setBusy(false) } }
    const fails = ready.filter((r) => r.status === "fail")
    return (
        <div className="tw-panel">
            <h3>Setup guide</h3>
            {fails.length ? <div className="tw-banner" role="alert"><div><b>Reminders, digest and polling stay locked until this is fixed:</b><ul>{fails.map((f) => <li key={f.id}>{f.label}: {f.detail}{f.fix ? ` — ${f.fix}` : ""}</li>)}</ul></div></div> : <p className="tw-sub"><Chip kind="ok">ready</Chip> Pipedrive and Slack are connected and the basics check out. {ready.filter((r) => r.status === "warn").length ? `${ready.filter((r) => r.status === "warn").length} warning(s) in the Automation tab's readiness list.` : ""}</p>}
            <h3>Presets</h3>
            <div className="tw-presets">{presets.map((p) => <div key={p.id} className="tw-preset"><b>{p.name}</b><p className="tw-sub">{p.description}</p>{isAdmin && <button className="tw-btn" disabled={busy} onClick={() => void run(async () => setDraft(await t("/config/draft", { preset: p.id })), "Draft ready: review the changes below")}>Review changes</button>}</div>)}</div>
            {draft.draft && <div className="tw-detail" role="region" aria-label="Draft changes">
                <div className="tw-row"><b>Draft{draft.preset ? ` · ${draft.preset}` : ""}</b><span className="tw-sub">by {draft.by}</span></div>
                {draft.changes.length ? <table className="tw-table"><thead><tr><th>Setting</th><th>Now</th><th>After publishing</th></tr></thead><tbody>{draft.changes.map((c) => { const n = nice(c); return <tr key={c.path}><td>{n.path}</td><td>{n.from}</td><td><b>{n.to}</b></td></tr> })}</tbody></table> : <p className="tw-sub">The draft makes no changes.</p>}
                {blockers.length > 0 && <div className="tw-detail fail" role="alert">Cannot publish yet: {blockers.map((b) => `${b.label}${b.fix ? ` (${b.fix})` : ""}`).join("; ")}</div>}
                <div className="tw-row"><button className="tw-btn primary" disabled={busy || !isAdmin} onClick={() => void run(() => t("/config/publish", {}), "Published")}>Publish</button><button className="tw-btn" disabled={busy} onClick={() => void run(() => t("/config/discard", {}), "Draft discarded")}>Discard</button></div>
            </div>}
            <h3>History</h3>
            <div className="tw-row"><span className="tw-sub">{versions.length ? `Last change: ${versions[0]!.kind} by ${versions[0]!.actor}, ${when(versions[0]!.at)}` : "No changes yet."}</span><span className="tw-grow" />{isAdmin && <button className="tw-btn" disabled={busy || !versions.length} onClick={() => void run(async () => { const r = await t("/config/undo", {}); onToast.ok(`Undid ${r.undid}`) }, "Reverted")}>Undo last change</button>}</div>
            {versions.length > 1 && <details><summary className="tw-sub">All saved versions ({versions.length})</summary><ol>{versions.map((v) => <li key={v.id} className="tw-sub">{when(v.at)} · {v.kind} · {v.actor}</li>)}</ol></details>}
            <h3>Preview messages</h3>
            <div className="tw-row" style={{ flexWrap: "wrap" }}>{PREVIEWS.map(([k, l]) => <button key={k} className={`tw-btn${kind === k ? " primary" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}<span className="tw-grow" /><button className="tw-btn" disabled={busy} onClick={() => void run(async () => { const r = await t("/config/test-send", { kind }); if (r.delivery.status !== "sent") throw new Error(r.delivery.error ?? "not delivered") }, "Sent to you in Slack")}>Send to me</button></div>
            <div className="tw-slackprev" aria-label="Message preview">{prev ? <SlackBlocks blocks={prev.blocks} /> : <span className="tw-sub">No preview available (connect Pipedrive for the digest).</span>}</div>
            <p className="tw-sub">Previews use sample data. "Send to me" delivers this exact message, marked as a test, to your own Slack DM only.</p>
        </div>
    )
}
