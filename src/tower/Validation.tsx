import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Chip, t, useToast, when, type TowerState } from "./shared.tsx"

type Status = "pass" | "fail" | "warn" | "skip" | "manual"
type Step = { id: string; title: string; status: Status; detail?: string; ms: number; callIds: string[] }
type Check = { id: string; status: Status; steps: Step[]; ms: number }
type Run = { id: string; tier: "offline" | "live"; startedAt: string; finishedAt?: string; envTag: string; target: string; checks: Check[]; summary: Record<Status, number>; calls: number; tokens: number; orphans: { kind: string; id: string }[]; aborted?: string }
type Meta = { id: string; stage: number; integration: string; feature: string; title: string; ref: string; write: boolean; only?: string; needs: string[]; tokens: number; offline?: Status | null; live?: Status | null }
type Call = { id: string; seq: number; at: string; integration: string; method: string; path: string; feature: string; status: number; ms: number; ok: boolean; errorClass?: string; error?: string; tokens?: number; rate: { dailyLeft?: number; retryAfter?: number }; reqBody?: unknown; resBody?: unknown; query?: Record<string, string>; docs: { verdict: string; reasons: string[] }; checkId?: string; stepId?: string; runId?: string }
type VState = { envTag: "sandbox" | "production"; pipedrive: { connected: boolean; demo: boolean; live: boolean; domain?: string }; slack: { connected: boolean; demo: boolean; live: boolean }; appToken: boolean; liveReady: boolean; running: { id: string; tier: string; done: number } | null; runs: { id: string; tier: "offline" | "live"; startedAt: string; summary: Record<Status, number>; calls: number; tokens: number; orphans: number; target: string; envTag: string }[]; budget: { dailyLeft: number | null } }
type Catalog = { stages: { n: number; name: string; live: string }[]; checks: Meta[]; assumptions: { id: string; text: string; source: string; checks: string[]; status: string; liveOnly?: boolean }[] }

const ICON: Record<Status, string> = { pass: "✓", fail: "✕", warn: "!", skip: "–", manual: "☝" }
const KIND: Record<Status, "ok" | "err" | "warn" | "mute" | "blue"> = { pass: "ok", fail: "err", warn: "warn", skip: "mute", manual: "blue" }
const St = ({ s }: { s?: Status | null }) => (s ? <Chip kind={KIND[s]}>{ICON[s]} {s}</Chip> : <Chip>not run</Chip>)
const worst = (xs: (Status | null | undefined)[]): Status | null => (["fail", "manual", "warn", "pass", "skip"] as Status[]).find((s) => xs.includes(s)) ?? null

export type ValMode = "requests" | "validation"
export function ModeToggle({ mode, onChange }: { mode: ValMode; onChange: (m: ValMode) => void }) {
    return (
        <h1 className="tw-title tw-dual" role="tablist" aria-label="Control tower sections">
            <button role="tab" aria-selected={mode === "requests"} className={mode === "requests" ? "on" : undefined} onClick={() => onChange("requests")}>Invite requests · control tower</button>
            <span className="tw-dual-sep" aria-hidden>|</span>
            <button role="tab" aria-selected={mode === "validation"} className={mode === "validation" ? "on" : undefined} onClick={() => onChange("validation")}>Validation testing suite</button>
        </h1>
    )
}

async function getText(path: string) { const r = await fetch("/api/tower" + path); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`); return r.text() }
const copy = async (text: string) => { try { await navigator.clipboard.writeText(text) } catch { const a = document.createElement("textarea"); a.value = text; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove() } }

export function Validation({ tower, refreshTower }: { tower: TowerState; refreshTower: () => void }) {
    const toast = useToast()
    const [v, setV] = useState<VState | null>(null); const [cat, setCat] = useState<Catalog | null>(null)
    const [tier, setTier] = useState<"offline" | "live">(() => (new URLSearchParams(location.search).get("tier") === "live" ? "live" : "offline"))
    const [run, setRun] = useState<Run | null>(null); const [busy, setBusy] = useState(false)
    const [view, setView] = useState<"results" | "log" | "ledger" | "matrix" | "compare" | "tools">("results")
    const [group, setGroup] = useState<"stage" | "integration" | "feature">("stage")
    const [open, setOpen] = useState<Set<string>>(new Set()); const [mask, setMask] = useState(true); const [onlyFail, setOnlyFail] = useState(false)
    const [calls, setCalls] = useState<Call[]>([]); const [callOpen, setCallOpen] = useState<Set<string>>(new Set())
    const [channel, setChannel] = useState(""); const [typed, setTyped] = useState(""); const [prod, setProd] = useState(false)
    const [stageSel, setStageSel] = useState<number[]>([]); const poll = useRef<number>(0)

    const load = useCallback(async () => {
        const [s, c] = await Promise.all([t("/validation/state"), t("/validation/catalog")]); setV(s); setCat(c)
        if (!run && s.runs[0]) { const r = await t(`/validation/runs/${s.runs.find((x: any) => x.tier === tier)?.id ?? s.runs[0].id}`); setRun(r.run) }
    }, [run, tier])
    useEffect(() => { void load().catch(toast.err) }, [tier])
    const chooseTier = (x: "offline" | "live") => { setTier(x); setRun(null); const u = new URL(location.href); u.searchParams.set("tier", x); history.replaceState(null, "", u) }
    const loadCalls = useCallback(async () => { const r = await t(`/validation/calls?limit=300${run ? "" : ""}`); setCalls(r.calls.reverse()) }, [])
    useEffect(() => { if (view === "log") void loadCalls() }, [view, run?.id])

    const metas = cat?.checks ?? []; const live = tier === "live"
    const locked = live && !v?.liveReady
    const execute = async (stages?: number[], checks?: string[]) => {
        setBusy(true); setRun(null)
        poll.current = window.setInterval(() => { t("/validation/current").then((r) => r.run && setRun(r.run)).catch(() => undefined) }, 400)
        try {
            const r = await t("/validation/run", { tier, stages, checks, slackChannel: channel || undefined, confirm: live ? { domain: typed, production: prod } : undefined })
            setRun(r.run); const sum = r.run.summary; toast.ok(`${sum.pass} passed, ${sum.fail} failed, ${sum.warn} warnings`); setOpen(new Set(r.run.checks.filter((c: Check) => c.status === "fail" || c.status === "warn").map((c: Check) => c.id)))
            await load(); refreshTower()
        } catch (e) { toast.err(e) } finally { window.clearInterval(poll.current); setBusy(false) }
    }
    const results = useMemo(() => new Map((run?.checks ?? []).map((c) => [c.id, c])), [run])
    const visible = metas.filter((m) => !m.only || m.only === tier)
    const groupKey = (m: Meta) => (group === "stage" ? `${m.stage} · ${cat?.stages.find((s) => s.n === m.stage)?.name}` : group === "integration" ? m.integration : m.feature)
    const groups = useMemo(() => { const g = new Map<string, Meta[]>(); for (const m of visible) { const k = groupKey(m); g.set(k, [...(g.get(k) ?? []), m]) } return [...g.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })) }, [visible, group, cat])
    const allIds = [...visible.map((m) => m.id)]
    const toggle = (id: string) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
    const exportAs = async (f: "md" | "json" | "curl") => { try { await copy(await getText(`/validation/export?format=${f}&mask=${mask ? 1 : 0}&failures=${onlyFail ? 1 : 0}${run ? `&runId=${run.id}` : ""}`)); toast.ok(`Copied ${f === "md" ? "Markdown" : f === "json" ? "JSON" : "cURL"} to the clipboard${mask && f !== "curl" ? " (emails/phones masked)" : ""}`) } catch (e) { toast.err(e) } }
    const download = async () => { try { const body = await getText(`/validation/export?format=json&mask=${mask ? 1 : 0}${run ? `&runId=${run.id}` : ""}`); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "application/json" })); a.download = `validation-${run?.id ?? "calls"}.json`; a.click() } catch (e) { toast.err(e) } }

    if (!v || !cat) return <p className="tw-empty">Loading validation suite…</p>
    const stageStatus = (n: number) => worst(visible.filter((m) => m.stage === n).map((m) => results.get(m.id)?.status))
    return (
        <div className="tw-val">
            <section className="tw-panel">
                <div className="tw-panel-h">
                    <div className="tw-seg" role="tablist" aria-label="Suite tier">
                        <button role="tab" aria-selected={!live} className={!live ? "on" : undefined} onClick={() => chooseTier("offline")}>Offline &amp; demo</button>
                        <button role="tab" aria-selected={live} className={live ? "on" : undefined} onClick={() => chooseTier("live")}>Live (with credentials){!v.liveReady ? " 🔒" : ""}</button>
                    </div>
                    <span className="tw-grow" />
                    {run && <><Chip kind={run.tier === "live" ? "warn" : "blue"}>{run.tier} · {run.target}</Chip><Chip>{run.calls} calls · ~{run.tokens} tokens</Chip></>}
                </div>
                <p className="tw-sub">{live ? "Runs the same checks against your real Pipedrive and Slack. Writes only touch records titled “[VT <run>] …” and are deleted in a finally block." : "Runs every check against the in-memory Pipedrive and Slack fakes (and strict mode: restricted scopes, 429, 5xx, network loss), with every call verified against the crawled docs. No credentials, nothing leaves this machine."}</p>
                {locked ? (
                    <div className="tw-lock"><b>Live tier is locked.</b> Connect Pipedrive with a real company domain and API token (demo data does not count), optionally Slack and a Slack app-level token. Everything under “Offline &amp; demo” already runs the exact same logic, so it is ready the moment credentials arrive.</div>
                ) : live && (
                    <div className="tw-gate">
                        <div className="tw-row"><span>Account <b>{v.pipedrive.domain}</b></span>
                            <label>Tag <select className="tw-in" value={v.envTag} onChange={(e) => t("/validation/env", { env: e.target.value }).then(load)}><option value="sandbox">sandbox</option><option value="production">production</option></select></label>
                            <Chip kind={v.pipedrive.live ? "ok" : "mute"}>Pipedrive live</Chip><Chip kind={v.slack.live ? "ok" : "mute"}>{v.slack.live ? "Slack live" : "Slack not connected"}</Chip><Chip kind={v.appToken ? "ok" : "mute"}>{v.appToken ? "Socket token" : "no app token"}</Chip>
                            {v.budget.dailyLeft != null && <Chip>{v.budget.dailyLeft} tokens left today</Chip>}</div>
                        <div className="tw-row">
                            <label className="tw-f">Slack test channel (id or name)<input className="tw-in" placeholder="C0123… or vt-sandbox" value={channel} onChange={(e) => setChannel(e.target.value)} /></label>
                            <label className="tw-f">Type the company domain to confirm writes<input className="tw-in" placeholder={v.pipedrive.domain} value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
                            {v.envTag === "production" && <label className="tw-check"><input type="checkbox" checked={prod} onChange={(e) => setProd(e.target.checked)} /> This is a <b>production</b> account; run anyway</label>}
                        </div>
                    </div>
                )}
                <div className="tw-stages">
                    {cat.stages.filter((s) => (live ? s.n < 8 || s.n === 11 : true)).map((s) => (
                        <button key={s.n} className={`tw-stage ${stageStatus(s.n) ?? ""}`} disabled={busy || locked || (live && s.n === 5 ? false : false)} title={s.live} onClick={() => void execute([s.n])}>
                            <span className="tw-stage-n">{s.n}</span><span>{s.name}</span>{stageStatus(s.n) && <span className="tw-stage-s">{ICON[stageStatus(s.n)!]}</span>}
                        </button>
                    ))}
                    <span className="tw-grow" />
                    <button className="tw-btn primary" disabled={busy || locked} onClick={() => void execute()}>{busy ? "Running…" : live ? "Run all stages" : "Run all checks"}</button>
                    {busy && <button className="tw-btn" onClick={() => t("/validation/stop", {})}>Stop</button>}
                </div>
                {run?.aborted && <p className="tw-warn-line">Run stopped: {run.aborted}</p>}
                {!!run?.orphans.length && <p className="tw-warn-line">{run.orphans.length} leftover record(s) from this run: {run.orphans.map((o) => `${o.kind} ${o.id}`).join(", ")}. Use “Sweep” under Tools.</p>}
            </section>

            <nav className="tw-tabs" role="tablist">
                {([["results", "Results"], ["log", "Call log"], ["ledger", "Assumptions"], ["matrix", "Capabilities"], ["compare", "Fake vs live"], ["tools", "Tools"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} className={view === k ? "on" : undefined} onClick={() => setView(k)}>{l}</button>)}
            </nav>

            {view === "results" && (
                <section className="tw-panel">
                    <div className="tw-panel-h">
                        {run ? <>{(["pass", "fail", "warn", "manual", "skip"] as Status[]).filter((s) => run.summary[s]).map((s) => <Chip key={s} kind={KIND[s]}>{run.summary[s]} {s}</Chip>)}<span className="tw-sub">run {run.id} · {when(run.startedAt)}</span></> : <span className="tw-sub">No run in this tier yet.</span>}
                        <span className="tw-grow" />
                        <label className="tw-sub">Group by <select className="tw-in" value={group} onChange={(e) => setGroup(e.target.value as any)}><option value="stage">stage</option><option value="integration">integration</option><option value="feature">feature</option></select></label>
                        <button className="tw-btn" onClick={() => setOpen(new Set(allIds))}>Expand all</button><button className="tw-btn" onClick={() => setOpen(new Set())}>Collapse all</button>
                    </div>
                    <div className="tw-export">
                        <span className="tw-sub">Copy for debugging:</span>
                        <button className="tw-btn" onClick={() => exportAs("md")}>Markdown</button><button className="tw-btn" onClick={() => exportAs("json")}>JSON</button><button className="tw-btn" onClick={() => exportAs("curl")}>cURL</button><button className="tw-btn" onClick={download}>Download JSON</button>
                        <label className="tw-check"><input type="checkbox" checked={mask} onChange={(e) => setMask(e.target.checked)} /> mask emails/phones</label>
                        <label className="tw-check"><input type="checkbox" checked={onlyFail} onChange={(e) => setOnlyFail(e.target.checked)} /> failures only</label>
                        <span className="tw-sub">Tokens are always redacted.</span>
                    </div>
                    {groups.map(([g, ms]) => (
                        <div key={g} className="tw-group">
                            <div className="tw-group-h"><b>{g}</b><St s={worst(ms.map((m) => results.get(m.id)?.status))} /></div>
                            {ms.map((m) => {
                                const r = results.get(m.id); const isOpen = open.has(m.id)
                                return (
                                    <div key={m.id} className={`tw-check-row ${r?.status ?? ""}`}>
                                        <button className="tw-check-h" aria-expanded={isOpen} onClick={() => toggle(m.id)}>
                                            <span className="tw-caret">{isOpen ? "▾" : "▸"}</span><St s={r?.status} /><span className="tw-check-t">{m.title}</span>
                                            <code className="tw-id">{m.id}</code>{m.write && <Chip kind="warn">writes</Chip>}<span className="tw-sub">{m.integration} · {m.feature}</span><span className="tw-grow" />{r && <span className="tw-sub">{r.ms} ms</span>}
                                        </button>
                                        <div className="tw-row tw-pad"><button className="tw-link" disabled={busy || locked || (live && !!m.only && m.only !== "live")} onClick={() => void execute(undefined, [m.id])}>run this check</button><span className="tw-sub">docs: {m.ref}{m.tokens ? ` · ~${m.tokens} tokens` : ""}</span></div>
                                        {isOpen && (r ? r.steps.map((s) => (
                                            <div key={s.id} className="tw-step">
                                                <div><St s={s.status} /> <b>{s.id}</b> {s.title} <span className="tw-sub">{s.ms} ms · {s.callIds.length} call{s.callIds.length === 1 ? "" : "s"}</span></div>
                                                {s.detail && <div className={`tw-detail ${s.status}`}>{s.detail}</div>}
                                                {s.callIds.length > 0 && <StepCalls ids={s.callIds} runId={run!.id} open={callOpen} setOpen={setCallOpen} onToast={toast} />}
                                            </div>
                                        )) : <div className="tw-step tw-sub">Not run yet in this tier.</div>)}
                                    </div>
                                )
                            })}
                        </div>
                    ))}
                </section>
            )}
            {view === "log" && <section className="tw-panel">
                <div className="tw-panel-h"><h3>Every Pipedrive/Slack call (last {calls.length})</h3><span className="tw-grow" /><button className="tw-btn" onClick={loadCalls}>Refresh</button><button className="tw-btn" onClick={() => exportAs("curl")}>Copy cURL</button></div>
                <CallTable calls={calls} open={callOpen} setOpen={setCallOpen} onToast={toast} />
            </section>}
            {view === "ledger" && <section className="tw-panel"><h3>Assumptions ledger</h3><p className="tw-sub">What the build assumes about the real services. Offline checks prove the code matches the docs; only the live tier can confirm the assumption itself.</p>
                <table className="tw-table"><thead><tr><th>#</th><th>Assumption</th><th>Source</th><th>Checks</th><th>Status</th></tr></thead><tbody>
                    {cat.assumptions.map((a) => <tr key={a.id}><td>{a.id}</td><td>{a.text}</td><td className="tw-sub">{a.source}</td><td className="tw-sub">{a.checks.join(", ")}</td><td><Chip kind={a.status === "confirmed-live" ? "ok" : a.status === "contradicted-live" ? "err" : a.status === "contract-checked" ? "blue" : "mute"}>{a.status.replace("-", " ")}</Chip>{a.liveOnly && a.status !== "confirmed-live" && <span className="tw-sub"> needs live</span>}</td></tr>)}
                </tbody></table></section>}
            {view === "matrix" && <Matrix cat={cat} />}
            {view === "compare" && <Compare />}
            {view === "tools" && <Tools v={v} run={run} typed={typed} onToast={toast} reload={load} />}
            {toast.toast && <div className={`tw-toast ${toast.toast.kind}`} role="status" onClick={toast.close}>{toast.toast.msg}</div>}
        </div>
    )
}

function StepCalls({ ids, runId, open, setOpen, onToast }: { ids: string[]; runId: string; open: Set<string>; setOpen: (s: Set<string>) => void; onToast: ReturnType<typeof useToast> }) {
    const [calls, setCalls] = useState<Call[]>([])
    useEffect(() => { t(`/validation/calls?runId=${runId}&limit=3000`).then((r) => setCalls(r.calls.filter((c: Call) => ids.includes(c.id)))).catch(() => undefined) }, [ids.join(","), runId])
    return <CallTable calls={calls} open={open} setOpen={setOpen} onToast={onToast} compact />
}

function CallTable({ calls, open, setOpen, onToast, compact }: { calls: Call[]; open: Set<string>; setOpen: (s: Set<string>) => void; onToast: ReturnType<typeof useToast>; compact?: boolean }) {
    const flip = (id: string) => { const n = new Set(open); n.has(id) ? n.delete(id) : n.add(id); setOpen(n) }
    if (!calls.length) return <p className="tw-sub">{compact ? "" : "No calls recorded yet."}</p>
    return (
        <table className="tw-table tw-calls"><thead><tr><th></th><th>Call</th><th>Status</th><th>ms</th><th>Tokens</th><th>Docs</th><th>Error</th></tr></thead><tbody>
            {calls.map((c) => (
                <>
                    <tr key={c.id} className={c.ok ? undefined : "bad"} onClick={() => flip(c.id)}>
                        <td>{open.has(c.id) ? "▾" : "▸"}</td><td><code>{c.integration === "slack" ? "slack " : ""}{c.method} {c.path}</code></td><td><Chip kind={c.ok ? "ok" : "err"}>{c.status || "net"}</Chip></td><td>{c.ms}</td><td>{c.tokens ?? ""}</td>
                        <td><Chip kind={c.docs.verdict === "match" ? "ok" : c.docs.verdict === "mismatch" ? "err" : "mute"}>{c.docs.verdict}</Chip></td><td className="tw-sub">{c.errorClass ? `${c.errorClass}: ${c.error ?? ""}` : ""}</td>
                    </tr>
                    {open.has(c.id) && <tr key={c.id + "d"}><td colSpan={7}><div className="tw-callbody">
                        <div className="tw-row"><button className="tw-btn" onClick={() => void copy(JSON.stringify({ request: c.reqBody, response: c.resBody, query: c.query }, null, 2)).then(() => onToast.ok("Copied call (tokens redacted)"))}>Copy request + response</button>
                            <button className="tw-btn" onClick={() => t("/validation/fixtures/promote", { callId: c.id }).then((r) => onToast.ok(`Saved ${r.file}`)).catch(onToast.err)} disabled={!c.ok}>Save as fixture</button><span className="tw-sub">{c.rate.dailyLeft != null ? `daily left ${c.rate.dailyLeft}` : ""}{c.rate.retryAfter ? ` · retry-after ${c.rate.retryAfter}s` : ""}</span></div>
                        {c.docs.reasons.length > 0 && <div className="tw-detail fail">{c.docs.reasons.join("; ")}</div>}
                        <div className="tw-cols"><div><b>Request</b><pre>{JSON.stringify({ query: c.query, body: c.reqBody }, null, 1)}</pre></div><div><b>Response</b><pre>{JSON.stringify(c.resBody, null, 1)}</pre></div></div>
                    </div></td></tr>}
                </>
            ))}
        </tbody></table>
    )
}

function Matrix({ cat }: { cat: Catalog }) {
    const [rows, setRows] = useState<{ feature: string; integration: string; checks: string[]; offline: Status | null; live: Status | null }[]>([])
    useEffect(() => { t("/validation/capabilities").then((r) => setRows(r.capabilities)) }, [])
    return <section className="tw-panel"><h3>Capabilities matrix</h3><p className="tw-sub">Per feature: the worst result across its checks, from the latest run of each tier. “Not run” on live means unproven against a real account.</p>
        <table className="tw-table"><thead><tr><th>Integration</th><th>Feature</th><th>Checks</th><th>Offline</th><th>Live</th></tr></thead><tbody>
            {rows.map((r) => <tr key={r.integration + r.feature}><td>{r.integration}</td><td>{r.feature}</td><td className="tw-sub">{r.checks.length}: {r.checks.join(", ")}</td><td><St s={r.offline} /></td><td><St s={r.live} /></td></tr>)}
        </tbody></table><p className="tw-sub">{cat.checks.length} checks in {cat.stages.length} stages.</p></section>
}

function Compare() {
    const [c, setC] = useState<any>(null)
    useEffect(() => { t("/validation/compare").then(setC) }, [])
    if (!c) return null
    if (!c.ready) return <section className="tw-panel"><h3>Fake vs live</h3><p className="tw-sub">Needs one run of each tier ({c.have.offline ? "offline ✓" : "offline missing"}, {c.have.live ? "live ✓" : "live missing"}). Then this shows where the fakes disagree with the real API, so the fakes and tests can be corrected.</p></section>
    return <section className="tw-panel"><h3>Fake vs live</h3><p className="tw-sub">Offline run {c.offlineRun} vs live run {c.liveRun}.</p>
        <table className="tw-table"><thead><tr><th>Check</th><th>Offline</th><th>Live</th><th></th><th>Where they differ</th></tr></thead><tbody>
            {c.checks.map((x: any) => <tr key={x.id}><td><code>{x.id}</code></td><td><St s={x.offline} /></td><td><St s={x.live} /></td><td>{x.same ? "✓ parity" : "≠"}</td><td className="tw-sub">{x.note}</td></tr>)}
        </tbody></table>
        <h4>Response fields</h4>
        {c.shapes.length ? <table className="tw-table"><thead><tr><th>Operation</th><th>Only in live (add to fake)</th><th>Only in fake (drop or verify)</th></tr></thead><tbody>
            {c.shapes.map((s: any) => <tr key={s.operation}><td><code>{s.operation}</code></td><td className="tw-sub">{s.onlyLive.join(", ")}</td><td className="tw-sub">{s.onlyFake.join(", ")}</td></tr>)}</tbody></table> : <p className="tw-sub">No field differences between the fakes and the real responses.</p>}
    </section>
}

function Tools({ v, run, typed, onToast, reload }: { v: VState; run: Run | null; typed: string; onToast: ReturnType<typeof useToast>; reload: () => void }) {
    const [res, setRes] = useState<any>(null)
    const sweep = async (dry: boolean) => { try { setRes(await t("/validation/sweep", { dryRun: dry, confirm: { domain: typed } })); if (!dry) reload() } catch (e) { onToast.err(e) } }
    return <section className="tw-panel"><h3>Tools</h3>
        <h4>Orphan sweeper</h4><p className="tw-sub">Finds leads and persons whose title starts with “[VT ” (left by a crashed run) and Slack messages tracked from past runs. Dry run first; deleting needs the company domain typed in the Live panel above.</p>
        <div className="tw-row"><button className="tw-btn" disabled={!v.liveReady} onClick={() => sweep(true)}>Dry run</button><button className="tw-btn danger" disabled={!v.liveReady || !typed} onClick={() => sweep(false)}>Delete leftovers</button>{!v.liveReady && <span className="tw-sub">Needs live Pipedrive credentials.</span>}</div>
        {res && <pre className="tw-pre">{JSON.stringify(res, null, 1)}</pre>}
        <h4>Saved runs</h4><p className="tw-sub">The last 20 runs are kept in <code>.data/validation-runs.json</code> (git-ignored; call bodies are not stored, only summaries).</p>
        <table className="tw-table"><thead><tr><th>Run</th><th>Tier</th><th>When</th><th>Result</th><th>Calls</th><th>Left over</th></tr></thead><tbody>
            {v.runs.map((r) => <tr key={r.id}><td><code>{r.id}</code></td><td>{r.tier}</td><td>{when(r.startedAt)}</td><td className="tw-sub">{Object.entries(r.summary).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(", ")}</td><td>{r.calls}</td><td>{r.orphans || ""}</td></tr>)}
            {!v.runs.length && <tr><td colSpan={6} className="tw-empty">No runs yet.</td></tr>}
        </tbody></table>
        <p className="tw-sub">Current run: {run?.id ?? "none"}. Fixtures saved from the call log land in <code>test/fixtures/live/</code> with tokens redacted and emails/phones masked.</p>
    </section>
}
