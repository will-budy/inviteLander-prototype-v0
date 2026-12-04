import { useCallback, useEffect, useMemo, useState } from "react"
import { Chip, errText, t, when, type ActionDef, type Row, type SlackView, type Template, type Rule } from "./shared.tsx"

type Data = { rows: Row[]; users: { id: number; name: string; email: string; active: boolean }[]; columns: { id: string; label: string }[]; actions: ActionDef[]; meter: { tokens: number; dailyLeft?: number } }
type Props = { slack: SlackView; onToast: { ok: (m: string) => void; err: (e: unknown) => void }; onChanged: () => void }

export function Requests({ slack, onToast, onChanged }: Props) {
    const [data, setData] = useState<Data | null>(null)
    const [loading, setLoading] = useState(false)
    const [archived, setArchived] = useState(false)
    const [q, setQ] = useState(""); const [track, setTrack] = useState("all"); const [owner, setOwner] = useState("all")
    const [sel, setSel] = useState<Set<string>>(new Set())
    const [open, setOpen] = useState<Row | null>(null)
    const [showAnswers, setShowAnswers] = useState(true)

    const load = useCallback(async () => {
        setLoading(true)
        try { const d: Data = await t(`/requests${archived ? "?archived=1" : ""}`); setData(d); setSel(new Set()); setOpen((o) => (o ? d.rows.find((r) => r.id === o.id) ?? null : null)); onChanged() }
        catch (e) { onToast.err(e) } finally { setLoading(false) }
    }, [archived])
    useEffect(() => { void load() }, [load])

    const rows = useMemo(() => (data?.rows ?? []).filter((r) => {
        if (track !== "all" && r.track !== track) return false
        if (owner !== "all" && String(r.ownerId ?? "none") !== owner) return false
        if (!q.trim()) return true
        const hay = (r.person.name + " " + r.person.email + " " + r.person.phone + " " + r.title + " " + Object.values(r.answers).join(" ")).toLowerCase()
        return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))
    }), [data, q, track, owner])

    if (!data) return <p className="tw-empty">{loading ? "Reading leads from Pipedrive…" : "Nothing loaded yet."}</p>
    const allSel = rows.length > 0 && rows.every((r) => sel.has(r.id))
    const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

    return (
        <div className="tw-requests">
            <div className="tw-toolbar">
                <input className="tw-in" placeholder="Search name, email, answers…" value={q} onChange={(e) => setQ(e.target.value)} />
                <select className="tw-in" value={track} onChange={(e) => setTrack(e.target.value)}><option value="all">All tracks</option><option value="invite">Invite</option><option value="senior-living">Senior Living</option></select>
                <select className="tw-in" value={owner} onChange={(e) => setOwner(e.target.value)}><option value="all">Any owner</option><option value="none">Unassigned</option>{data.users.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}</select>
                <label className="tw-check"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Include archived</label>
                <label className="tw-check"><input type="checkbox" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} /> Answer columns</label>
                <button className="tw-btn" onClick={load} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</button>
                <span className="tw-grow" />
                <Chip>{rows.length} of {data.rows.length} requests</Chip>
                <Chip kind="mute">{data.meter.tokens} tokens this session{data.meter.dailyLeft != null ? ` · ${data.meter.dailyLeft} left today` : ""}</Chip>
            </div>

            {sel.size > 0 && <ActionBar data={data} ids={[...sel]} label={`${sel.size} selected`} onToast={onToast} onDone={load} />}

            <div className="tw-scroll">
                <table className="tw-table">
                    <thead><tr>
                        <th><input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(rows.map((r) => r.id)))} aria-label="Select all" /></th>
                        <th>Received</th><th>Name</th><th>Track</th><th>Contact</th><th>Owner</th><th>Labels</th>
                        {showAnswers && data.columns.map((c) => <th key={c.id}>{c.label}</th>)}
                    </tr></thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.id} className={open?.id === r.id ? "on" : undefined} onClick={() => setOpen(r)}>
                                <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.person.name}`} /></td>
                                <td className="tw-nowrap">{when(r.createdAt)}</td>
                                <td><b>{r.person.name || "—"}</b>{r.archived && <> <Chip kind="warn">archived</Chip></>}</td>
                                <td><Chip kind={r.track === "senior-living" ? "ok" : "blue"}>{r.track === "senior-living" ? "Senior Living" : r.track === "invite" ? "Invite" : "Other"}</Chip>{r.unverified && <> <Chip kind="warn">unverified</Chip></>}</td>
                                <td>{r.person.email || "—"}<br /><span className="tw-sub">{r.person.phone}</span></td>
                                <td>{r.ownerName || <span className="tw-sub">Unassigned</span>}</td>
                                <td>{r.labels.map((l) => <Chip key={l}>{l.replace("Budy · ", "")}</Chip>)}</td>
                                {showAnswers && data.columns.map((c) => <td key={c.id} className="tw-ans">{r.answers[c.id] ?? ""}</td>)}
                            </tr>
                        ))}
                        {!rows.length && <tr><td colSpan={7 + (showAnswers ? data.columns.length : 0)} className="tw-empty">No requests match. {data.rows.length === 0 ? "Run setup, then submit a form (with forwarding on) or use demo data." : ""}</td></tr>}
                    </tbody>
                </table>
            </div>

            {open && <Drawer row={open} data={data} slack={slack} onClose={() => setOpen(null)} onToast={onToast} onDone={load} />}
        </div>
    )
}

function ActionBar({ data, ids, label, onToast, onDone }: { data: Data; ids: string[]; label: string; onToast: Props["onToast"]; onDone: () => void }) {
    const [key, setKey] = useState(data.actions[0]!.key)
    const [ownerId, setOwnerId] = useState<string>(String(data.users[0]?.id ?? ""))
    const [text, setText] = useState("")
    const [busy, setBusy] = useState(false)
    const a = data.actions.find((x) => x.key === key)!
    const cost = a.tokens * ids.length
    const run = async () => {
        if (a.danger && !confirm(`${a.label} on ${ids.length} lead(s)? This cannot be undone.`)) return
        setBusy(true)
        try {
            const r = await t("/requests/action", { key, ids, ownerId: Number(ownerId), text, labelIds: [] })
            const bad = r.results.filter((x: any) => !x.ok)
            bad.length ? onToast.err(`${r.results.length - bad.length} done, ${bad.length} failed: ${bad[0].error}`) : onToast.ok(`${a.label}: ${ids.length} done`)
            onDone()
        } catch (e) { onToast.err(e) } finally { setBusy(false) }
    }
    return (
        <div className="tw-actionbar">
            <b>{label}</b>
            <select className="tw-in" value={key} onChange={(e) => setKey(e.target.value)}>{data.actions.filter((x) => x.key !== "labels").map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
            {a.needs === "owner" && <select className="tw-in" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>{data.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}
            {a.needs === "text" && <input className="tw-in" placeholder="Note text" value={text} onChange={(e) => setText(e.target.value)} />}
            <span className="tw-sub"><code>{a.method} {a.path}</code> · {a.tokens} tokens each · <b>{cost}</b> total · scope {a.scopes.join(", ") || "base"}</span>
            <button className={`tw-btn ${a.danger ? "danger" : "primary"}`} disabled={busy || (a.needs === "text" && !text.trim())} onClick={run}>{busy ? "Working…" : `Run on ${ids.length}`}</button>
        </div>
    )
}

function Drawer({ row, data, slack, onClose, onToast, onDone }: { row: Row; data: Data; slack: SlackView; onClose: () => void; onToast: Props["onToast"]; onDone: () => void }) {
    const [channels, setChannels] = useState<{ id: string; name: string }[]>([])
    const [templates, setTemplates] = useState<Template[]>([]); const [ch, setCh] = useState(""); const [tpl, setTpl] = useState("auto")
    useEffect(() => {
        if (!slack.connected) return
        t("/slack/channels").then((r) => { setChannels(r.channels); setCh(r.channels[0]?.id ?? "") }).catch(() => undefined)
        setTemplates(slack.templates)
    }, [slack.connected])
    const post = async () => { try { const r = await t("/slack/resend", { leadId: row.id, channel: ch, templateId: tpl }); r.delivery.status === "sent" ? onToast.ok("Posted to Slack") : onToast.err(`Slack: ${r.delivery.error}`) } catch (e) { onToast.err(e) } }
    return (
        <aside className="tw-drawer" aria-label="Request details">
            <div className="tw-drawer-h"><div><h3>{row.person.name || row.title}</h3><span className="tw-sub">{row.title}</span></div><button className="tw-btn" onClick={onClose} aria-label="Close">✕</button></div>
            <dl className="tw-dl">
                <dt>Email</dt><dd>{row.person.email || "—"}</dd><dt>Phone</dt><dd>{row.person.phone || "—"}{row.person.phone && row.unverified ? " (unverified)" : ""}</dd>
                <dt>Owner</dt><dd>{row.ownerName || "Unassigned"}</dd><dt>Received</dt><dd>{when(row.createdAt)}</dd><dt>Updated</dt><dd>{when(row.updatedAt)}</dd>
                <dt>Labels</dt><dd>{row.labels.join(", ") || "—"}</dd><dt>Answers from</dt><dd>{row.answerSource === "pipedrive" ? "Pipedrive custom fields" : row.answerSource === "store" ? "local store (fallback)" : "none yet — run setup"}</dd>
            </dl>
            <h4>Form answers</h4>
            <dl className="tw-dl">{Object.keys(row.answers).length ? data.columns.filter((c) => row.answers[c.id]).map((c) => <><dt key={c.id + "k"}>{c.label}</dt><dd key={c.id + "v"}>{row.answers[c.id]}</dd></>) : <dd>—</dd>}</dl>
            <p><a href={row.url} target="_blank" rel="noreferrer">Open in Pipedrive ↗</a></p>
            <h4>Actions <span className="tw-sub">(documented API calls, cost shown)</span></h4>
            <ActionBar data={data} ids={[row.id]} label="This lead" onToast={onToast} onDone={onDone} />
            <h4>Slack</h4>
            {slack.connected ? (
                <div className="tw-row">
                    <select className="tw-in" value={ch} onChange={(e) => setCh(e.target.value)}>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</select>
                    <select className="tw-in" value={tpl} onChange={(e) => setTpl(e.target.value)}><option value="auto">Auto (by track)</option>{templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                    <button className="tw-btn primary" onClick={post}>Post to Slack</button>
                </div>
            ) : <p className="tw-sub">Connect Slack to post this request to a channel.</p>}
        </aside>
    )
}
export { errText }
