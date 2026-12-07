import { useCallback, useEffect, useRef, useState } from "react"
import { Chip, t, when } from "./shared.tsx"

type Toasts = { ok: (m: string) => void; err: (e: unknown) => void }
type QRow = { id: string; title: string; track: string; unverified: boolean; owner: { id: number | null; name: string }; state: string; claimed: boolean; claimedBy?: string; createdAt: string; ageMin: number; sla: { status: string; dueAt?: string }; person: { name: string; email: string; phone: string }; url: string; lastEvent?: { kind: string; at: string } }
type QData = { rows: QRow[]; total: number; counts: Record<string, number>; states: string[] }
type View = "mine" | "unclaimed" | "aging" | "all"
type Saved = { id: number; name: string; query: { view?: View; track?: string; state?: string; q?: string } }
const VIEWS: [View, string][] = [["unclaimed", "Unclaimed"], ["mine", "Mine"], ["aging", "Aging"], ["all", "All"]]
export const dur = (m: number) => (m >= 2880 ? `${Math.floor(m / 1440)} d` : m >= 120 ? `${Math.floor(m / 60)} h` : `${m} min`)
const SLA: Record<string, { kind: "ok" | "err" | "warn" | "mute"; label: string }> = { ok: { kind: "ok", label: "on track" }, "due-soon": { kind: "warn", label: "due soon" }, overdue: { kind: "err", label: "overdue" }, met: { kind: "mute", label: "met" }, off: { kind: "mute", label: "no SLA" } }

export function Queue({ onToast, canAct }: { onToast: Toasts; canAct: boolean }) {
    const [view, setView] = useState<View>("unclaimed"); const [track, setTrack] = useState(""); const [state, setState] = useState(""); const [q, setQ] = useState("")
    const [data, setData] = useState<QData | null>(null); const [sel, setSel] = useState<Set<string>>(new Set()); const [cur, setCur] = useState(0); const [open, setOpen] = useState<string | null>(null)
    const [saved, setSaved] = useState<Saved[]>([]); const [users, setUsers] = useState<{ id: number; name: string }[]>([]); const [live, setLive] = useState(false); const [busy, setBusy] = useState(false)
    const search = useRef<HTMLInputElement>(null)
    const load = useCallback(async () => {
        const p = new URLSearchParams({ view, ...(track && { track }), ...(state && { state }), ...(q && { q }) })
        try { const d: QData = await t(`/queue?${p}`); setData(d); setSel((s) => new Set([...s].filter((id) => d.rows.some((r) => r.id === id)))) } catch (e) { onToast.err(e) }
    }, [view, track, state, q])
    useEffect(() => { const id = setTimeout(() => void load(), q ? 250 : 0); return () => clearTimeout(id) }, [load])
    useEffect(() => { t("/views").then((r) => setSaved(r.views)).catch(() => undefined); t("/requests").then((r) => setUsers(r.users.filter((u: any) => u.active))).catch(() => undefined) }, [])
    // live updates: refresh (debounced) whenever anything happens to a lead
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined; const es = new EventSource("/api/tower/stream")
        es.addEventListener("hello", () => setLive(true)); es.addEventListener("lead", () => { clearTimeout(timer); timer = setTimeout(() => void load(), 600) }); es.onerror = () => setLive(false)
        return () => { clearTimeout(timer); es.close() }
    }, [load])
    const rows = data?.rows ?? []
    const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
    const bulk = async (body: Record<string, unknown>, done: string) => { setBusy(true); try { const r = await t("/queue/bulk", { ids: [...sel], ...body }); const bad = r.results.filter((x: any) => !x.ok); bad.length ? onToast.err(new Error(`${bad.length} of ${r.results.length} failed: ${bad[0].error}`)) : onToast.ok(done); setSel(new Set()); void load() } catch (e) { onToast.err(e) } finally { setBusy(false) } }
    // keyboard: j/k move, x select, Enter open, / search, Esc close
    useEffect(() => {
        const k = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement).tagName; if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") { if (e.key === "Escape") (e.target as HTMLElement).blur(); return }
            if (e.metaKey || e.ctrlKey || e.altKey) return
            if (e.key === "j") setCur((c) => Math.min(rows.length - 1, c + 1)); else if (e.key === "k") setCur((c) => Math.max(0, c - 1))
            else if (e.key === "x" && rows[cur]) toggle(rows[cur]!.id); else if (e.key === "Enter" && rows[cur]) setOpen(rows[cur]!.id)
            else if (e.key === "/") { e.preventDefault(); search.current?.focus() } else if (e.key === "Escape") setOpen(null)
        }
        window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k)
    }, [rows, cur])
    const saveView = async () => { const name = prompt("Name this view"); if (!name) return; try { await t("/views", { name, query: { view, track, state, q } }); setSaved((await t("/views")).views); onToast.ok("View saved") } catch (e) { onToast.err(e) } }
    const apply = (s: Saved) => { setView(s.query.view ?? "unclaimed"); setTrack(s.query.track ?? ""); setState(s.query.state ?? ""); setQ(s.query.q ?? "") }

    return (
        <div className="tw-queue">
            <div className="tw-subtabs" role="tablist" aria-label="Queue views">
                {VIEWS.map(([v, label]) => <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : undefined} onClick={() => { setView(v); setCur(0) }}>{label}{data && <span className="tw-count">{data.counts[v]}</span>}</button>)}
                <span className="tw-grow" /><Chip kind={live ? "ok" : "mute"}>{live ? "live" : "offline"}</Chip>
            </div>
            <div className="tw-toolbar">
                <input ref={search} className="tw-in" aria-label="Search leads" placeholder="Search name, email, phone…  ( / )" value={q} onChange={(e) => setQ(e.target.value)} />
                <select className="tw-in" aria-label="Track" value={track} onChange={(e) => setTrack(e.target.value)}><option value="">All tracks</option><option value="invite">Invite</option><option value="senior-living">Senior Living</option></select>
                <select className="tw-in" aria-label="State" value={state} onChange={(e) => setState(e.target.value)}><option value="">Any state</option>{data?.states.map((s) => <option key={s}>{s}</option>)}</select>
                <select className="tw-in" aria-label="Saved views" value="" onChange={(e) => { const s = saved.find((x) => String(x.id) === e.target.value); if (s) apply(s) }}><option value="">Saved views…</option>{saved.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
                <button className="tw-btn" onClick={() => void saveView()}>Save view</button>
            </div>
            {sel.size > 0 && canAct && (
                <div className="tw-bulk" role="region" aria-label="Bulk actions"><b>{sel.size} selected</b>
                    <select className="tw-in" aria-label="Assign to" defaultValue="" disabled={busy} onChange={(e) => { if (e.target.value) void bulk({ action: "assign", ownerId: Number(e.target.value) }, "Assigned"); e.target.value = "" }}><option value="">Assign to…</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                    <select className="tw-in" aria-label="Mark as" defaultValue="" disabled={busy} onChange={(e) => { if (e.target.value) void bulk({ action: "state", state: e.target.value }, "Updated"); e.target.value = "" }}><option value="">Mark as…</option>{["contacted", "invited", "activated", "declined"].map((s) => <option key={s}>{s}</option>)}</select>
                    <button className="tw-btn danger" disabled={busy} onClick={() => confirm(`Archive ${sel.size} lead(s) in Pipedrive?`) && void bulk({ action: "archive", reason: "archived from queue" }, "Archived")}>Archive</button>
                    <button className="tw-btn" onClick={() => setSel(new Set())}>Clear</button></div>
            )}
            <div className="tw-tablewrap"><table className="tw-table" aria-label="Lead queue"><thead><tr><th><input type="checkbox" aria-label="Select all" checked={!!rows.length && sel.size === rows.length} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} /></th><th>Lead</th><th>Owner</th><th>State</th><th>Age</th><th>SLA</th><th>Last activity</th></tr></thead>
                <tbody>
                    {rows.map((r, i) => <tr key={r.id} className={i === cur ? "on" : undefined} tabIndex={0} aria-selected={sel.has(r.id)} onClick={() => { setCur(i); setOpen(r.id) }} onKeyDown={(e) => e.key === "Enter" && setOpen(r.id)}>
                        <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${r.title}`} checked={sel.has(r.id)} onChange={() => toggle(r.id)} /></td>
                        <td><b>{r.title}</b><div className="tw-sub">{r.person.email || r.person.phone}{r.unverified ? " · unverified" : ""} · {r.track === "invite" ? "Invite" : "Senior Living"}</div></td>
                        <td>{r.owner.name || "—"}{r.claimed && <div className="tw-sub">claimed{r.claimedBy ? ` by ${r.claimedBy}` : ""}</div>}</td>
                        <td><Chip kind={r.state === "activated" ? "ok" : r.state === "declined" || r.state === "no-response" ? "mute" : "blue"}>{r.state}</Chip></td>
                        <td title={when(r.createdAt)}>{dur(r.ageMin)}</td>
                        <td><Chip kind={SLA[r.sla.status]?.kind}>{SLA[r.sla.status]?.label}</Chip></td>
                        <td className="tw-sub">{r.lastEvent ? `${r.lastEvent.kind.replace("lifecycle.", "").replace(/[._]/g, " ")} · ${when(r.lastEvent.at)}` : ""}</td>
                    </tr>)}
                    {data && !rows.length && <tr><td colSpan={7} className="tw-empty">{view === "unclaimed" ? "Nothing is waiting. Everything has an owner who claimed it." : "No leads match."}</td></tr>}
                </tbody></table></div>
            <p className="tw-sub">Keys: <kbd>j</kbd>/<kbd>k</kbd> move · <kbd>x</kbd> select · <kbd>Enter</kbd> open · <kbd>/</kbd> search · <kbd>Esc</kbd> close</p>
            {open && <LeadDrawer id={open} canAct={canAct} onClose={() => setOpen(null)} onToast={onToast} onChanged={() => void load()} />}
        </div>
    )
}

type Detail = { lead: any; lifecycle?: { state: string; token: string; canMoveTo: string[] }; events: { id: number; at: string; kind: string; actor?: string; data?: any }[]; deliveries: any[]; messages: any[]; queue?: QRow }
const label = (k: string) => ({ "lifecycle.requested": "Request received", "slack.posted": "Posted to Slack", "reminder.sent": "Reminder sent", "claimed": "Claimed", "assigned": "Assigned by rules", "message.sent": "Text sent", "message.delivered": "Text delivered", "message.failed": "Text failed", "message.undelivered": "Text not delivered" } as Record<string, string>)[k] ?? k.replace("lifecycle.", "Status: ").replace("action.", "Action: ").replace(/[._]/g, " ")
export function LeadDrawer({ id, canAct, onClose, onToast, onChanged }: { id: string; canAct: boolean; onClose: () => void; onToast: Toasts; onChanged: () => void }) {
    const [d, setD] = useState<Detail | null>(null); const [busy, setBusy] = useState(false)
    const load = useCallback(() => t(`/lead/${encodeURIComponent(id)}`).then(setD).catch((e) => { onToast.err(e); onClose() }), [id])
    useEffect(() => { setD(null); void load() }, [load])
    const go = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); onToast.ok(ok); await load(); onChanged() } catch (e) { onToast.err(e) } finally { setBusy(false) } }
    return (
        <aside className="tw-drawer" role="dialog" aria-modal="false" aria-label="Lead details">
            <div className="tw-row"><h3>{d?.lead.title ?? "Loading…"}</h3><span className="tw-grow" /><button className="tw-btn" onClick={onClose} aria-label="Close details">Close</button></div>
            {d && <>
                <p className="tw-sub">{d.lead.person.name} · {d.lead.person.email} {d.lead.person.phone} · owner {d.lead.ownerName || "none"} {d.lead.url && <a href={d.lead.url} target="_blank" rel="noreferrer">Open in Pipedrive</a>}</p>
                {d.lifecycle && <div className="tw-row" style={{ flexWrap: "wrap" }}><Chip kind="blue">{d.lifecycle.state}</Chip>
                    {canAct && d.lifecycle.canMoveTo.filter((s) => s !== d.lifecycle!.state).map((s) => <button key={s} className="tw-btn" disabled={busy} onClick={() => void go(() => t("/lifecycle/transition", { leadId: id, state: s }), `Marked ${s}`)}>{s}</button>)}
                    {canAct && d.lifecycle.state !== "activated" && <button className="tw-btn primary" disabled={busy} onClick={() => confirm("Text the requester their invite now?") && void go(() => t("/lifecycle/send-invite", { leadId: id }), "Invite text queued")}>Send invite text</button>}
                    <a className="tw-sub" href={`/status/${d.lifecycle.token}`} target="_blank" rel="noreferrer">Requester's status page</a></div>}
                <h4>Answers</h4>
                <dl className="tw-dl">{Object.entries(d.lead.answers as Record<string, string>).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <h4>Timeline</h4>
                <ol className="tw-timeline">{d.events.map((e) => <li key={e.id}><b>{label(e.kind)}</b>{e.actor ? ` · ${e.actor}` : ""}<span className="tw-sub"> · {when(e.at)}</span>{e.kind === "assigned" && e.data?.steps && <div className="tw-sub">{(e.data.steps as string[]).join(" → ")}</div>}{e.data?.note && <div className="tw-sub">{e.data.note}</div>}</li>)}{!d.events.length && <li className="tw-sub">No activity recorded yet.</li>}</ol>
                {(d.messages.length > 0 || d.deliveries.some((x) => x.status !== "sent")) && <><h4>Delivery problems and texts</h4>
                    {d.messages.map((m) => <div key={m.id} className="tw-detail">{m.kind} text to {m.to} · <Chip kind={m.status === "delivered" || m.status === "sent" ? "ok" : m.status === "queued" ? "warn" : "err"}>{m.status}</Chip>{m.explain && <div className="tw-sub"><b>{m.explain.title}.</b> {m.explain.cause} {m.explain.fix}</div>}</div>)}
                    {d.deliveries.filter((x) => x.status !== "sent").map((x) => <div key={x.id} className="tw-detail fail">{x.purpose ?? "channel"} → {x.channelName} · <Chip kind={x.status === "queued" ? "warn" : "err"}>{x.status}</Chip>{x.explain && <div className="tw-sub"><b>{x.explain.title}.</b> {x.explain.cause} {x.explain.fix}</div>}</div>)}</>}
            </>}
        </aside>
    )
}
