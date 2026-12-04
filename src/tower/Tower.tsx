import { useEffect, useState } from "react"
import { Requests } from "./Requests.tsx"
import { ModeToggle, Validation, type ValMode } from "./Validation.tsx"
import { SlackTab } from "./Slack.tsx"
import { Chip, Toast, t, useToast, useTowerState, when, type PdView } from "./shared.tsx"

type Tab = "requests" | "setup" | "slack"

export function Tower() {
    const { state, refresh } = useTowerState()
    const toast = useToast()
    const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get("tab") as Tab) || "requests")
    const [mode, setMode] = useState<ValMode>(() => (new URLSearchParams(location.search).get("mode") === "validation" ? "validation" : "requests"))
    const goMode = (m: ValMode) => { setMode(m); const u = new URL(location.href); m === "validation" ? u.searchParams.set("mode", m) : u.searchParams.delete("mode"); history.replaceState(null, "", u) }
    const go = (x: Tab) => { setTab(x); const u = new URL(location.href); u.searchParams.set("tab", x); history.replaceState(null, "", u) }
    if (!state) return <main className="tw"><p className="tw-empty">Control tower is not available. It runs only on localhost, and is off when <code>TOWER=off</code> or in production.</p></main>
    const pd = state.pipedrive
    return (
        <main className="tw">
            <div className="tw-head">
                <div><ModeToggle mode={mode} onChange={goMode} /><p className="tw-sub">Read invite requests from Pipedrive, act on them through the documented API, and manage the Slack alerts. Runs locally; credentials stay on this machine.</p></div>
                <div className="tw-status">
                    <Chip kind={pd.connected ? "ok" : "mute"}>Pipedrive: {pd.connected ? (pd.demo ? "demo data" : pd.domain) : "not connected"}</Chip>
                    <Chip kind={state.slack.connected ? "ok" : "mute"}>Slack: {state.slack.connected ? (state.slack.demo ? "demo" : state.slack.team) : "not connected"}</Chip>
                    {state.slack.activeRules > 0 && <Chip kind="blue">{state.slack.activeRules} auto-post rule{state.slack.activeRules > 1 ? "s" : ""}</Chip>}
                </div>
            </div>
            {mode === "validation" ? <Validation tower={state} refreshTower={refresh} /> : !pd.connected ? <Connect onToast={toast} refresh={refresh} /> : (
                <>
                    <nav className="tw-tabs" role="tablist">
                        {(["requests", "setup", "slack"] as Tab[]).map((x) => <button key={x} role="tab" aria-selected={tab === x} className={tab === x ? "on" : undefined} onClick={() => go(x)}>{x === "requests" ? "Requests" : x === "setup" ? "Pipedrive setup" : "Slack alerts"}</button>)}
                    </nav>
                    {tab === "requests" && <Requests slack={state.slack} onToast={toast} onChanged={refresh} />}
                    {tab === "setup" && <Setup pd={pd} onToast={toast} refresh={refresh} />}
                    {tab === "slack" && <SlackTab slack={state.slack} onToast={toast} refresh={refresh} />}
                </>
            )}
            {toast.toast && <Toast msg={toast.toast.msg} kind={toast.toast.kind} onClose={toast.close} />}
        </main>
    )
}

function Connect({ onToast, refresh }: { onToast: ReturnType<typeof useToast>; refresh: () => void }) {
    const [domain, setDomain] = useState(""); const [token, setToken] = useState(""); const [remember, setRemember] = useState(false); const [forward, setForward] = useState(false); const [busy, setBusy] = useState(false)
    const go = async (demo: boolean) => { setBusy(true); try { await t("/pipedrive/connect", demo ? { demo: true } : { companyDomain: domain, apiToken: token, remember, forward }); onToast.ok("Connected"); refresh() } catch (e) { onToast.err(e) } finally { setBusy(false) } }
    return (
        <div className="tw-panel tw-narrow">
            <h2>Connect Pipedrive</h2>
            <p className="tw-sub">Enter the company domain and API token (Pipedrive → Personal preferences → API). We test it with <code>GET /api/v1/users/me</code> before anything else.</p>
            <label className="tw-f">Company domain<span className="tw-sub"> (the part before .pipedrive.com)</span><input className="tw-in" placeholder="acme" value={domain} onChange={(e) => setDomain(e.target.value)} autoComplete="off" /></label>
            <label className="tw-f">API token<input className="tw-in" type="password" autoComplete="off" placeholder="paste token" value={token} onChange={(e) => setToken(e.target.value)} /></label>
            <label className="tw-check"><input type="checkbox" checked={forward} onChange={(e) => setForward(e.target.checked)} /> Also send form submissions made on <i>this</i> local lander to this Pipedrive <span className="tw-sub">(off by default so local testing doesn't write test leads into your real CRM)</span></label>
            <label className="tw-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember on this machine (writes <code>.data/tower.json</code>, git-ignored)</label>
            <div className="tw-row"><button className="tw-btn primary" disabled={busy || !domain || !token} onClick={() => go(false)}>{busy ? "Testing…" : "Test & connect"}</button><button className="tw-btn" disabled={busy} onClick={() => go(true)}>Use demo data</button></div>
            <p className="tw-sub">Demo data runs the real client against an in-memory Pipedrive, with sample invite and Senior Living requests, so you can try every screen without credentials.</p>
        </div>
    )
}

function Setup({ pd, onToast, refresh }: { pd: PdView; onToast: ReturnType<typeof useToast>; refresh: () => void }) {
    const [log, setLog] = useState<any[]>([]); const [busy, setBusy] = useState(false)
    const load = () => t("/pipedrive/log").then((r) => setLog(r.log)).catch(() => undefined)
    useEffect(() => { void load() }, [])
    const run = async () => { setBusy(true); try { const r = await t("/pipedrive/setup", {}); onToast.ok(r.created.labels.length + r.created.fields.length ? `Created ${r.created.labels.length} labels, ${r.created.fields.length} fields` : "Already set up — nothing to create"); refresh(); void load() } catch (e) { onToast.err(e) } finally { setBusy(false) } }
    return (
        <div className="tw-slack">
            <section className="tw-panel">
                <div className="tw-panel-h"><h3>Connection</h3><Chip kind="ok">{pd.user?.name} · {pd.user?.email}</Chip>{pd.user?.company && <Chip>{pd.user.company}</Chip>}<span className="tw-grow" />
                    <button className="tw-btn" onClick={() => t("/pipedrive/disconnect", {}).then(refresh)}>Disconnect</button></div>
                <p className="tw-sub">Daily API tokens: {pd.meter?.dailyLeft != null ? `${pd.meter.dailyLeft} requests left today (x-daily-requests-left)` : "not reported yet"} · this session {pd.meter?.tokens ?? 0} tokens over {pd.meter?.calls ?? 0} calls{pd.meter?.burstLimit ? ` · burst ${pd.meter.burstRemaining}/${pd.meter.burstLimit} per 2s` : ""}.</p>
                <p>Local submissions → this Pipedrive: <Chip kind={pd.forwardSubmissions ? "warn" : "mute"}>{pd.forwardSubmissions ? "ON (new form submissions create leads here)" : "off"}</Chip> <span className="tw-sub">Change it by reconnecting.</span></p>
            </section>
            <section className="tw-panel">
                <div className="tw-panel-h"><h3>One-time setup (answers as custom fields)</h3>{pd.mapping ? <Chip kind="ok">done {when(pd.mapping.setupAt)} · {pd.mapping.labels} labels · {pd.mapping.fields} fields</Chip> : <Chip kind="warn">not run</Chip>}</div>
                <p className="tw-sub">Creates (if missing) three lead labels (<code>Budy · Invite</code>, <code>Budy · Senior Living</code>, <code>Budy · Unverified</code>) and one text custom field per form question, then remembers their keys. New submissions from this lander are then labelled and carry their answers as fields, so they show up as columns here. Safe to re-run: it reuses what exists. Calls: <code>GET /api/v1/leadLabels</code>, <code>POST /api/v1/leadLabels</code>, <code>GET /api/v2/dealFields</code>, <code>POST /api/v2/dealFields</code>. Leads inherit Deal custom fields, so these appear on Deals too. Needs admin-level field permissions.</p>
                <button className="tw-btn primary" disabled={busy} onClick={run}>{busy ? "Working…" : pd.mapping ? "Re-run setup" : "Run setup"}</button>
            </section>
            <section className="tw-panel">
                <div className="tw-panel-h"><h3>API call log</h3><span className="tw-grow" /><button className="tw-btn" onClick={load}>Refresh</button></div>
                <table className="tw-table"><thead><tr><th>When</th><th>Call</th><th>Status</th><th>Tokens</th></tr></thead><tbody>
                    {log.slice(0, 30).map((l, i) => <tr key={i}><td className="tw-nowrap">{when(l.at)}</td><td><code>{l.method} {l.path}</code></td><td><Chip kind={l.status < 300 ? "ok" : "err"}>{l.status}</Chip></td><td>{l.tokens}</td></tr>)}
                    {!log.length && <tr><td colSpan={4} className="tw-empty">No calls yet.</td></tr>}
                </tbody></table>
            </section>
        </div>
    )
}
