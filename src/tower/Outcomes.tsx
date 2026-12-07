import { useEffect, useState } from "react"
import { Chip, t } from "./shared.tsx"
import { dur } from "./Queue.tsx"

type O = { days: number; totals: { requests: number; claimed: number; unclaimedOpen: number }; timeToClaim: { n: number; medianMin: number | null; p90Min: number | null }; series: { day: string; created: number; claimed: number }[]; backlog: { label: string; count: number }[]; owners: { owner: string; open: number; unclaimed: number }[]; escalations: { reminders: number; escalated: number }; funnel: { step: string; n: number }[]; lost: { declined: number; noResponse: number }; form: { steps: { step: string; n: number }[]; questions: { question: string; n: number }[]; errors: { error: string; n: number }[] } }
const BLUE = "var(--budy)", GREY = "color-mix(in srgb, var(--mute) 70%, transparent)"

/** Horizontal bars with the value printed on the bar; SVG so it prints and scales, with a text table for screen readers. */
function Bars({ rows, color = BLUE, title }: { rows: { label: string; value: number; note?: string }[]; color?: string; title: string }) {
    const max = Math.max(1, ...rows.map((r) => r.value)), h = 26
    return (<figure className="tw-fig"><figcaption>{title}</figcaption>
        <svg viewBox={`0 0 520 ${rows.length * h + 4}`} role="img" aria-label={title} width="100%">{rows.map((r, i) => <g key={r.label} transform={`translate(0 ${i * h + 2})`}><text x="0" y="16" fontSize="12" fill="currentColor">{r.label}</text><rect x="150" y="4" width={Math.max(2, (r.value / max) * 280)} height="16" rx="3" fill={color} /><text x={150 + Math.max(2, (r.value / max) * 280) + 6} y="17" fontSize="12" fill="currentColor">{r.value}{r.note ? ` ${r.note}` : ""}</text></g>)}</svg>
        <table className="tw-sr"><caption>{title}</caption><tbody>{rows.map((r) => <tr key={r.label}><th>{r.label}</th><td>{r.value}</td></tr>)}</tbody></table></figure>)
}
function Daily({ series }: { series: O["series"] }) {
    const max = Math.max(1, ...series.map((d) => Math.max(d.created, d.claimed))), w = 520 / series.length
    return (<figure className="tw-fig"><figcaption>Requests and claims per day</figcaption>
        <svg viewBox="0 0 520 110" role="img" aria-label="Requests and claims per day" width="100%">{series.map((d, i) => <g key={d.day}><title>{`${d.day}: ${d.created} new, ${d.claimed} claimed`}</title><rect x={i * w + 1} y={90 - (d.created / max) * 80} width={Math.max(1, w / 2 - 1)} height={(d.created / max) * 80} fill={BLUE} /><rect x={i * w + w / 2} y={90 - (d.claimed / max) * 80} width={Math.max(1, w / 2 - 1)} height={(d.claimed / max) * 80} fill={GREY} /></g>)}<line x1="0" x2="520" y1="90.5" y2="90.5" stroke="currentColor" opacity=".3" /><text x="0" y="106" fontSize="10" fill="currentColor">{series[0]?.day}</text><text x="520" y="106" fontSize="10" textAnchor="end" fill="currentColor">{series.at(-1)?.day}</text></svg>
        <div className="tw-legend"><span><i style={{ background: BLUE }} /> new</span><span><i style={{ background: GREY }} /> claimed</span></div></figure>)
}
export function Outcomes() {
    const [days, setDays] = useState(30); const [o, setO] = useState<O | null>(null); const [err, setErr] = useState("")
    useEffect(() => { setO(null); t(`/outcomes?days=${days}`).then(setO).catch((e) => setErr(String(e.message ?? e))) }, [days])
    if (err) return <p className="tw-empty">{err}</p>; if (!o) return <p className="tw-empty">Loading…</p>
    const f0 = o.funnel[0]?.n || 1
    return (
        <div className="tw-outcomes">
            <div className="tw-row"><h3>Outcomes</h3><span className="tw-grow" /><select className="tw-in" aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}</select></div>
            <div className="tw-kpis">
                <div className="tw-kpi"><b>{o.timeToClaim.medianMin == null ? "—" : dur(o.timeToClaim.medianMin)}</b><span>median time to claim</span></div>
                <div className="tw-kpi"><b>{o.timeToClaim.p90Min == null ? "—" : dur(o.timeToClaim.p90Min)}</b><span>90th percentile</span></div>
                <div className="tw-kpi"><b>{o.totals.unclaimedOpen}</b><span>unclaimed now</span></div>
                <div className="tw-kpi"><b>{o.escalations.escalated}</b><span>escalations ({o.escalations.reminders} reminders)</span></div>
                <div className="tw-kpi"><b>{o.totals.requests}</b><span>requests</span></div>
            </div>
            <div className="tw-grid2">
                <Daily series={o.series} />
                <Bars title="Unclaimed backlog by age" rows={o.backlog.map((b) => ({ label: b.label, value: b.count }))} color="var(--warn)" />
                <Bars title="Request → activation" rows={o.funnel.map((s) => ({ label: s.step, value: s.n, note: `(${Math.round((s.n / f0) * 100)}%)` }))} />
                <Bars title="Open load per owner" rows={o.owners.map((x) => ({ label: x.owner, value: x.open, note: x.unclaimed ? `· ${x.unclaimed} unclaimed` : "" }))} />
            </div>
            {(o.lost.declined > 0 || o.lost.noResponse > 0) && <p className="tw-sub">Did not convert: {o.lost.declined} declined, {o.lost.noResponse} no response.</p>}
            <h3>Form funnel</h3>
            {o.form.steps.some((s) => s.n) ? <div className="tw-grid2"><Bars title="Visitors reaching each step" rows={o.form.steps.map((s) => ({ label: s.step, value: s.n }))} />{o.form.questions.length > 0 && <Bars title="Visitors reaching each question" rows={o.form.questions.map((q) => ({ label: q.question, value: q.n }))} />}</div> : <p className="tw-sub">No lander visits recorded in this period yet.</p>}
            {o.form.errors.length > 0 && <p><Chip kind="warn">errors</Chip> {o.form.errors.map((e) => `${e.error} ×${e.n}`).join(", ")}</p>}
        </div>
    )
}
