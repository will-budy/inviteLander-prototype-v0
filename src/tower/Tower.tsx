import { useEffect, useState } from "react"
import { Requests } from "./Requests.tsx"
import { ModeToggle, Validation, type ValMode } from "./Validation.tsx"
import { SlackTab } from "./Slack.tsx"
import { AutomationTab } from "./Automation.tsx"
import { AccessTab } from "./Access.tsx"
import { Queue } from "./Queue.tsx"
import { Outcomes } from "./Outcomes.tsx"
import { Health } from "./Health.tsx"
import { ConfigPanel } from "./ConfigPanel.tsx"
import { Chip, Toast, canDo, errText, t, useMe, useToast, useTowerState, when, type PdView } from "./shared.tsx"

type Tab = "queue" | "outcomes" | "requests" | "setup" | "slack" | "automation" | "config" | "health" | "access"
const TAB_LABEL: Record<Tab, string> = { queue: "Queue", outcomes: "Outcomes", requests: "All requests", setup: "Pipedrive setup", slack: "Slack alerts", automation: "Automation", config: "Configuration", health: "Health", access: "Access" }

export function Tower() {
    const { me, reload } = useMe()
    if (!me) return <main className="tw"><p className="tw-empty">Loading…</p></main>
    if (me.enabled && !me.user) return <SignIn loginConfigured={me.loginConfigured} />
    return <TowerInner me={me} reload={reload} />
}

function SignIn({ loginConfigured }: { loginConfigured: boolean }) {
    const err = new URLSearchParams(location.search).get("login_error")
    return (
        <main className="tw"><div className="tw-modal" style={{ margin: "4rem auto", position: "static" }}>
            <h2>Invite control tower</h2>
            <p className="tw-sub">Sign in with your Slack account to continue. Your Slack workspace decides who can get in; an admin decides what you can do.</p>
            {err && <div className="tw-detail fail" role="alert">{err}</div>}
            {loginConfigured ? <a className="tw-btn primary" href="/api/auth/login">Sign in with Slack</a> : <div className="tw-detail fail" role="alert">Sign in with Slack is not configured on this server (SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, SLACK_REDIRECT_URI).</div>}
        </div></main>
    )
}

function TowerInner({ me, reload }: { me: NonNullable<ReturnType<typeof useMe>["me"]>; reload: () => void }) {
    const { state, refresh } = useTowerState()
    const toast = useToast()
    const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get("tab") as Tab) || "queue")
    const [mode, setMode] = useState<ValMode>(() => (new URLSearchParams(location.search).get("mode") === "validation" ? "validation" : "requests"))
    const goMode = (m: ValMode) => { setMode(m); const u = new URL(location.href); m === "validation" ? u.searchParams.set("mode", m) : u.searchParams.delete("mode"); history.replaceState(null, "", u) }
    const [modal, setModal] = useState(false)
    const go = (x: Tab) => { setTab(x); const u = new URL(location.href); u.searchParams.set("tab", x); history.replaceState(null, "", u) }
    if (!state) return <main className="tw"><p className="tw-empty">Control tower is not available. It runs on localhost, or behind sign-in when <code>AUTH=on</code>, and is off when <code>TOWER=off</code>.</p></main>
    const pd = state.pipedrive
    return (
        <main className="tw">
            <div className="tw-head">
                <div><ModeToggle mode={mode} onChange={goMode} /><p className="tw-sub">Read invite requests from Pipedrive, act on them through the documented API, and manage the Slack alerts. Runs locally; credentials stay on this machine.</p></div>
                <div className="tw-status">
                    <Chip kind={pd.connected ? "ok" : "mute"}>Pipedrive: {pd.connected ? (pd.demo ? "demo data" : pd.domain) : "not connected"}</Chip>
                    {!pd.connected && <button className="tw-btn primary" onClick={() => setModal(true)}>Connect Pipedrive</button>}
                    <Chip kind={state.slack.connected ? "ok" : "mute"}>Slack: {state.slack.connected ? (state.slack.demo ? "demo" : state.slack.team) : "not connected"}</Chip>
                    {me.enabled && me.user && <><Chip kind="blue">{me.user.name} · {me.user.role}</Chip><button className="tw-btn" onClick={() => fetch("/api/auth/logout", { method: "POST" }).then(reload)}>Sign out</button></>}
                    {state.slack.activeRules > 0 && <Chip kind="blue">{state.slack.activeRules} auto-post rule{state.slack.activeRules > 1 ? "s" : ""}</Chip>}
                </div>
            </div>
            {mode === "validation" ? <Validation tower={state} refreshTower={refresh} /> : (
                <>
                    {!pd.connected && <div className="tw-banner" role="status"><span>Not connected to Pipedrive. You can look around; tables are empty until you connect real credentials or use demo data.</span><span className="tw-grow" /><button className="tw-btn primary" onClick={() => setModal(true)}>Connect Pipedrive…</button><button className="tw-btn" onClick={() => t("/pipedrive/connect", { demo: true }).then(() => { toast.ok("Demo data loaded"); refresh() }).catch(toast.err)}>Use demo data</button></div>}
                    <nav className="tw-tabs" role="tablist">
                        {(["queue", "outcomes", "requests", "setup", "slack", "automation", "config", "health", ...(canDo(me, "admin") ? ["access"] : [])] as Tab[]).map((x) => <button key={x} role="tab" aria-selected={tab === x} className={tab === x ? "on" : undefined} onClick={() => go(x)}>{TAB_LABEL[x]}</button>)}
                    </nav>
                    {tab === "queue" && (pd.connected ? <Queue onToast={toast} canAct={canDo(me, "agent")} /> : <EmptyRequests onConnect={() => setModal(true)} />)}
                    {tab === "outcomes" && (pd.connected ? <Outcomes /> : <EmptyRequests onConnect={() => setModal(true)} />)}
                    {tab === "config" && <ConfigPanel onToast={toast} isAdmin={canDo(me, "admin")} refresh={refresh} />}
                    {tab === "health" && <Health onToast={toast} canAct={canDo(me, "agent")} isAdmin={canDo(me, "admin")} />}
                    {tab === "requests" && (pd.connected ? <Requests slack={state.slack} onToast={toast} onChanged={refresh} /> : <EmptyRequests onConnect={() => setModal(true)} />)}
                    {tab === "setup" && (pd.connected ? <Setup pd={pd} onToast={toast} refresh={refresh} /> : <SetupPreview onConnect={() => setModal(true)} />)}
                    {tab === "slack" && <SlackTab slack={state.slack} onToast={toast} refresh={refresh} />}
                    {tab === "access" && canDo(me, "admin") && <AccessTab onToast={toast} />}
                    {tab === "automation" && <AutomationTab slack={state.slack} onToast={toast} refresh={refresh} />}
                </>
            )}
            {modal && <ConnectModal onClose={() => setModal(false)} onToast={toast} refresh={refresh} />}
            {toast.toast && <Toast msg={toast.toast.msg} kind={toast.toast.kind} onClose={toast.close} />}
        </main>
    )
}

function ConnectModal({ onClose, onToast, refresh }: { onClose: () => void; onToast: ReturnType<typeof useToast>; refresh: () => void }) {
    const [domain, setDomain] = useState(""); const [token, setToken] = useState(""); const [remember, setRemember] = useState(false); const [forward, setForward] = useState(false)
    const [env, setEnv] = useState<"sandbox" | "production">("sandbox"); const [busy, setBusy] = useState(false); const [error, setError] = useState("")
    useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k) }, [busy, onClose])
    const go = async (demo: boolean) => {
        setBusy(true); setError("")
        try { await t("/pipedrive/connect", demo ? { demo: true } : { companyDomain: domain, apiToken: token, remember, forward, env }); setToken(""); onToast.ok(demo ? "Demo data loaded" : `Connected to ${domain}`); refresh(); onClose() }
        catch (e) { setError(errText(e)) } finally { setBusy(false) }
    }
    return (
        <div className="tw-modal-bg" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
            <div className="tw-modal" role="dialog" aria-modal="true" aria-labelledby="tw-cm-t">
                <h2 id="tw-cm-t">Connect Pipedrive</h2>
                <p className="tw-sub">Enter the company domain and API token (Pipedrive → Personal preferences → API). It is tested with <code>GET /api/v1/users/me</code> and held on this machine's server only; it is never sent to the browser again.</p>
                <label className="tw-f">Company domain<span className="tw-sub"> (the part before .pipedrive.com)</span><input className="tw-in" placeholder="acme" value={domain} onChange={(e) => setDomain(e.target.value)} autoFocus autoComplete="off" /></label>
                <label className="tw-f">API token<input className="tw-in" type="password" autoComplete="off" placeholder="paste token" value={token} onChange={(e) => setToken(e.target.value)} /></label>
                <label className="tw-f">Account type<select className="tw-in" value={env} onChange={(e) => setEnv(e.target.value as "sandbox" | "production")}><option value="sandbox">Sandbox / test account</option><option value="production">Production account</option></select><span className="tw-sub">Production needs a second confirmation before the validation suite writes anything.</span></label>
                <label className="tw-check"><input type="checkbox" checked={forward} onChange={(e) => setForward(e.target.checked)} /> <span>Also send form submissions made on <i>this</i> local lander to this Pipedrive <span className="tw-sub">(off by default)</span></span></label>
                <label className="tw-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span>Remember on this machine (writes <code>.data/tower.json</code>, git-ignored)</span></label>
                {error && <div className="tw-detail fail" role="alert">{error}</div>}
                <div className="tw-row"><button className="tw-btn primary" disabled={busy || !domain || !token} onClick={() => go(false)}>{busy ? "Testing…" : "Test & connect"}</button><button className="tw-btn" disabled={busy} onClick={() => go(true)}>Use demo data instead</button><span className="tw-grow" /><button className="tw-btn" disabled={busy} onClick={onClose}>Cancel</button></div>
                <p className="tw-sub">After connecting, open <b>Validation testing suite → Live</b> to run the documented checks against this account.</p>
            </div>
        </div>
    )
}

const COLS = ["Received", "Name", "Track", "Contact", "Owner", "Labels"]
function EmptyRequests({ onConnect }: { onConnect: () => void }) {
    return (
        <div className="tw-requests">
            <div className="tw-toolbar"><input className="tw-in" placeholder="Search name, email, answers…" disabled /><select className="tw-in" disabled><option>All tracks</option></select><select className="tw-in" disabled><option>Any owner</option></select><span className="tw-grow" /><Chip>0 requests</Chip></div>
            <div className="tw-scroll"><table className="tw-table"><thead><tr><th />{COLS.map((c) => <th key={c}>{c}</th>)}<th>Form answers…</th></tr></thead>
                <tbody><tr><td colSpan={COLS.length + 2} className="tw-empty">No requests to show. Invite and Senior Living requests appear here once Pipedrive is connected, one row per lead with every form answer as a column. <button className="tw-link" onClick={onConnect}>Connect Pipedrive</button></td></tr></tbody></table></div>
        </div>
    )
}
function SetupPreview({ onConnect }: { onConnect: () => void }) {
    return (
        <div className="tw-slack"><section className="tw-panel"><div className="tw-panel-h"><h3>One-time setup (answers as custom fields)</h3></div>
            <p className="tw-sub">After connecting, setup creates (if missing) three lead labels (<code>Budy · Invite</code>, <code>Budy · Senior Living</code>, <code>Budy · Unverified</code>) and one text custom field per form question, so answers are queryable in Pipedrive. It is idempotent.</p>
            <button className="tw-btn primary" onClick={onConnect}>Connect Pipedrive…</button></section></div>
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
