import { useCallback, useEffect, useState } from "react"
import { Chip, t, when, type Rule, type SlackView } from "./shared.tsx"

type Toasts = { ok: (m: string) => void; err: (e: unknown) => void }
type Step = { afterMin: number; action: "thread" | "dm" | "escalate" }
type Ready = { id: string; label: string; status: "ok" | "warn" | "fail" | "info"; detail: string; fix?: string }
type Dry = { lead: { title: string; owner?: string }; rules: { id: string; name: string; wouldPost: boolean; reasons: string[]; channel: string; ping: string; dm: null | { to: string; held: boolean; capped: boolean }; notes: string[]; repeat: string }[]; reminders: { enabled: boolean; steps: { afterMin: number; action: string; dueAt: string }[] } }
type EvRule = { scope?: "ours" | "all"; id: string; name: string; enabled: boolean; kinds: string[]; channel: string; channelName: string; mentionOwner: boolean; dmOwner: boolean; thread: boolean }
type Auto = {
    reminders: { enabled: boolean; businessOnly: boolean; steps: Step[]; hours: { tz: string; start: number; end: number; days: number[] }; escalation: { target: string }; snoozeMin: number }
    digest: { enabled: boolean; hour: number; days: number[]; channel: string; channelName: string }
    limits: { dmPerDay: number }; queue: number
    events: { poll: { enabled: boolean; intervalMin: number }; rules: EvRule[]; webhook: { enabled: boolean; url?: string; ids: number[] } }
}
type Tracked = { leadId: string; title: string; channelName: string; ageMin: number; sent: number[]; stopped?: string; snoozeUntil?: string; next: null | { action: string; inMin: number } }
type Info = { escalation?: { display: string; placeholder: boolean }; auto: Auto; tracked: Tracked[]; events: { at: string; kind: string; title: string; source: string; delivered: number; note?: string }[]; defaultOwner: { id?: number; name?: string } }
type Person = { id: number; name: string; email: string; active: boolean; slackId?: string; via: string; error?: string }
const KINDS = ["lead.created", "lead.owner_changed", "lead.labels_changed", "lead.archived", "lead.unarchived", "lead.deleted", "deal.created", "deal.stage_changed", "deal.status_changed", "deal.deleted", "note.created"]
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const dur = (m: number) => (m >= 1440 ? `${m / 1440} d` : m >= 60 ? `${m / 60} h` : `${m} min`)

export function AutomationTab({ slack, onToast, refresh }: { slack: SlackView; onToast: Toasts; refresh: () => void }) {
    const [info, setInfo] = useState<Info>(); const [people, setPeople] = useState<{ people: Person[]; slackUsers: { id: string; name: string }[] }>()
    const [channels, setChannels] = useState<{ id: string; name: string }[]>([]); const [url, setUrl] = useState(""); const [preview, setPreview] = useState(""); const [ready, setReady] = useState<Ready[]>([]); const [dry, setDry] = useState<Dry>(); const [dryLead, setDryLead] = useState(""); const [urlMsg, setUrlMsg] = useState("")
    const load = useCallback(() => t("/automation").then(setInfo).catch(onToast.err), [])
    useEffect(() => { if (slack.connected) { load(); t("/slack/channels").then((r) => setChannels(r.channels)).catch(() => undefined); t("/automation/people").then(setPeople).catch(() => undefined); t("/automation/readiness").then((r) => setReady(r.items)).catch(() => undefined) } }, [slack.connected])
    if (!slack.connected) return <div className="tw-panel tw-narrow"><h2>Automation</h2><p className="tw-sub">Connect Slack (Slack alerts tab) to configure routing, reminders, the digest and Pipedrive events. Demo mode works without credentials.</p></div>
    if (!info) return <div className="tw-panel">Loading…</div>
    const a = info.auto
    const save = (patch: Partial<Record<keyof Auto, unknown>>, msg = "Saved") => t("/automation/settings", patch).then(() => { onToast.ok(msg); load() }).catch(onToast.err)
    const saveRules = (rules: Rule[]) => t("/slack/rules", { rules }).then(() => { onToast.ok("Rule saved"); refresh() }).catch(onToast.err)
    const patchRule = (r: Rule, p: Record<string, unknown>) => saveRules(slack.rules.map((x) => (x.id === r.id ? ({ ...x, ...p } as Rule) : x)))
    const routing = (r: Rule) => ({ here: "here", mentionOwner: true, dmOwner: true, fallback: "channel", ownerChannels: {}, ...((r as any).routing ?? {}) })
    const run = (p: Promise<any>, msg: (r: any) => string) => p.then((r) => { onToast.ok(msg(r)); load() }).catch(onToast.err)
    const setStep = (i: number, p: Partial<Step>) => save({ reminders: { steps: a.reminders.steps.map((s, j) => (j === i ? { ...s, ...p } : s)) } })
    const evRules = a.events.rules
    const patchEv = (id: string, p: Partial<EvRule>) => save({ events: { rules: evRules.map((r) => (r.id === id ? { ...r, ...p } : r)) } })
    return (
        <div className="tw-stack">
            <div className="tw-panel">
                <div className="tw-panel-h"><h2>Readiness</h2><span className="tw-grow" /><button className="tw-btn" onClick={() => t("/automation/readiness").then((r) => setReady(r.items)).catch(onToast.err)}>Re-check</button></div>
                <table className="tw-table"><tbody>{ready.map((x) => <tr key={x.id}><td><Chip kind={x.status === "ok" ? "ok" : x.status === "fail" ? "err" : x.status === "warn" ? "warn" : "mute"}>{x.status}</Chip></td><td>{x.label}</td><td className="tw-sub">{x.detail}{x.fix ? ` · Fix: ${x.fix}` : ""}</td></tr>)}</tbody></table>
            </div>
            <div className="tw-panel">
                <div className="tw-panel-h"><h2>Explain / dry run</h2></div>
                <p className="tw-sub">Shows what a lead would trigger (who is pinged, which rule skips it and why, when each reminder is due) without posting anything.</p>
                <div className="tw-row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <select className="tw-in" value={dryLead} onChange={(e) => setDryLead(e.target.value)}><option value="">sample lead</option>{info.tracked.map((x) => <option key={x.leadId} value={x.leadId}>{x.title}</option>)}</select>
                    <button className="tw-btn" onClick={() => t(`/automation/dry-run${dryLead ? `?lead=${encodeURIComponent(dryLead)}` : ""}`).then(setDry).catch(onToast.err)}>Explain</button>
                </div>
                {dry && <><p><b>{dry.lead.title}</b> · owner {dry.lead.owner ?? "?"}</p>
                    <table className="tw-table"><thead><tr><th>Rule</th><th>Posts?</th><th>Where / who</th><th>Why not / notes</th></tr></thead><tbody>
                        {dry.rules.map((r) => <tr key={r.id}><td>{r.name}</td><td><Chip kind={r.wouldPost ? "ok" : "warn"}>{r.wouldPost ? "yes" : "no"}</Chip></td><td>{r.channel} {r.ping} {r.dm ? `· DM ${r.dm.to}${r.dm.held ? " (held: quiet hours)" : ""}${r.dm.capped ? " (skipped: daily cap)" : ""}` : ""}</td><td>{[...r.reasons, ...r.notes].join("; ")}</td></tr>)}</tbody></table>
                    <p className="tw-sub">Reminders {dry.reminders.enabled ? "on" : "off"}: {dry.reminders.steps.map((s) => `${s.action} at ${when(s.dueAt)}`).join(" → ")}</p></>}
            </div>
            <div className="tw-panel">
                <h2>Routing and duplicates</h2>
                <p className="tw-sub">Who gets pinged for a new lead. Default owner: <b>{info.defaultOwner.name ?? "unknown"}</b> (every lead starts with the default owner, so "unclaimed" means still the default owner).</p>
                {slack.rules.length === 0 && <p className="tw-sub">No rules yet. Pick a default channel in the Slack alerts tab.</p>}
                {slack.rules.map((r) => { const g = routing(r); return (
                    <div key={r.id} className="tw-row" style={{ flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 8 }}>
                        <b>{r.name}</b>
                        <label>Channel ping <select className="tw-in" value={g.here} onChange={(e) => patchRule(r, { routing: { ...g, here: e.target.value } })}><option value="here">@here</option><option value="channel">@channel</option><option value="none">none</option></select></label>
                        <label className="tw-check"><input type="checkbox" checked={g.mentionOwner} onChange={(e) => patchRule(r, { routing: { ...g, mentionOwner: e.target.checked } })} /> @-mention owner</label>
                        <label className="tw-check"><input type="checkbox" checked={g.dmOwner} onChange={(e) => patchRule(r, { routing: { ...g, dmOwner: e.target.checked } })} /> DM owner</label>
                        <label>No Slack match <select className="tw-in" value={g.fallback} onChange={(e) => patchRule(r, { routing: { ...g, fallback: e.target.value } })}><option value="channel">post to channel anyway</option><option value="skip">skip</option></select></label>
                        <label className="tw-check"><input type="checkbox" checked={!!g.quiet} onChange={(e) => patchRule(r, { routing: { ...g, quiet: e.target.checked ? { start: 20, end: 8 } : undefined } })} /> Hold DMs overnight</label>
                        {g.quiet && <span>{" "}<input className="tw-in" type="number" min={0} max={23} style={{ width: 55 }} defaultValue={g.quiet.start} onBlur={(e) => patchRule(r, { routing: { ...g, quiet: { ...g.quiet, start: Number(e.target.value) } } })} />–<input className="tw-in" type="number" min={0} max={23} style={{ width: 55 }} defaultValue={g.quiet.end} onBlur={(e) => patchRule(r, { routing: { ...g, quiet: { ...g.quiet, end: Number(e.target.value) } } })} /> h</span>}
                        <label>Repeat submission <select className="tw-in" value={(r as any).repeat ?? "thread"} onChange={(e) => patchRule(r, { repeat: e.target.value })}><option value="thread">reply in original thread (1/day)</option><option value="message">new message</option><option value="ignore">ignore</option></select></label>
                    </div>) })}
                <div className="tw-row" style={{ gap: 8, marginTop: 6 }}><label>DM cap per person per day <input className="tw-in" type="number" min={0} style={{ width: 70 }} defaultValue={a.limits.dmPerDay} onBlur={(e) => save({ limits: { dmPerDay: Number(e.target.value) } })} /></label><span className="tw-sub">0 = unlimited{info.auto.queue ? ` · ${info.auto.queue} DM(s) held for quiet hours` : ""}</span></div>
                <h3>People</h3>
                <p className="tw-sub">Pipedrive users are matched to Slack users by email (needs the <code>users:read.email</code> scope). Override a match if emails differ.</p>
                <table className="tw-table"><thead><tr><th>Pipedrive user</th><th>Email</th><th>Slack</th><th /></tr></thead><tbody>
                    {(people?.people ?? []).filter((p) => p.active).map((p) => (
                        <tr key={p.id}><td>{p.name}</td><td>{p.email}</td>
                            <td>{p.slackId ? <Chip kind="ok">{p.slackId}{p.via === "override" ? " (manual)" : ""}</Chip> : <Chip kind="warn">{p.error ?? "no match"}</Chip>}</td>
                            <td><select className="tw-in" value={p.via === "override" ? p.slackId : ""} onChange={(e) => t("/automation/people/override", { pdUserId: p.id, slackId: e.target.value }).then(() => t("/automation/people").then(setPeople)).catch(onToast.err)}>
                                <option value="">auto (by email)</option>{(people?.slackUsers ?? []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></td></tr>))}
                </tbody></table>
            </div>

            <div className="tw-panel">
                <h2>Unclaimed-lead reminders</h2>
                <div className="tw-row" style={{ flexWrap: "wrap", gap: 12 }}>
                    <label className="tw-check"><input type="checkbox" checked={a.reminders.enabled} onChange={(e) => save({ reminders: { enabled: e.target.checked } })} /> Enabled</label>
                    <label className="tw-check"><input type="checkbox" checked={a.reminders.businessOnly} onChange={(e) => save({ reminders: { businessOnly: e.target.checked } })} /> Count business hours only</label>
                    <label>Time zone <input className="tw-in" style={{ width: 170 }} defaultValue={a.reminders.hours.tz} onBlur={(e) => save({ reminders: { hours: { tz: e.target.value } } })} /></label>
                    <label>From <input className="tw-in" type="number" min={0} max={23} style={{ width: 60 }} defaultValue={a.reminders.hours.start} onBlur={(e) => save({ reminders: { hours: { start: Number(e.target.value) } } })} /></label>
                    <label>to <input className="tw-in" type="number" min={1} max={24} style={{ width: 60 }} defaultValue={a.reminders.hours.end} onBlur={(e) => save({ reminders: { hours: { end: Number(e.target.value) } } })} /></label>
                    <span>{DAYS.map((d, i) => <label key={d} className="tw-check" style={{ marginRight: 6 }}><input type="checkbox" checked={a.reminders.hours.days.includes(i)} onChange={(e) => save({ reminders: { hours: { days: e.target.checked ? [...a.reminders.hours.days, i] : a.reminders.hours.days.filter((x) => x !== i) } } })} />{d}</label>)}</span>
                </div>
                <h3>Steps</h3>
                {a.reminders.steps.map((s, i) => (
                    <div key={i} className="tw-row" style={{ gap: 8, marginBottom: 6 }}>
                        after <input className="tw-in" type="number" min={1} style={{ width: 80 }} defaultValue={s.afterMin} onBlur={(e) => setStep(i, { afterMin: Number(e.target.value) })} /> min ({dur(s.afterMin)}) →
                        <select className="tw-in" value={s.action} onChange={(e) => setStep(i, { action: e.target.value as Step["action"] })}><option value="thread">reply in thread (owner mentioned)</option><option value="dm">DM the owner</option><option value="escalate">escalate</option></select>
                        <button className="tw-btn" onClick={() => save({ reminders: { steps: a.reminders.steps.filter((_, j) => j !== i) } })}>Remove</button>
                    </div>))}
                <div className="tw-row" style={{ gap: 12, flexWrap: "wrap" }}>
                    <button className="tw-btn" onClick={() => save({ reminders: { steps: [...a.reminders.steps, { afterMin: 60, action: "thread" }] } })}>Add step</button>
                    <label>Escalation target <input className="tw-in" style={{ width: 160 }} defaultValue={a.reminders.escalation.target} onBlur={(e) => save({ reminders: { escalation: { target: e.target.value } } })} /></label>
                    <select className="tw-in" value="" onChange={(e) => e.target.value && save({ reminders: { escalation: { target: e.target.value } } })}><option value="">pick a Slack user…</option>{(people?.slackUsers ?? []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                    {info.escalation && (info.escalation.placeholder ? <Chip kind="warn">“{a.reminders.escalation.target}” is still a placeholder</Chip> : <Chip kind="ok">resolves to {info.escalation.display}</Chip>)}
                    <label>Snooze (min) <input className="tw-in" type="number" min={5} style={{ width: 80 }} defaultValue={a.reminders.snoozeMin} onBlur={(e) => save({ reminders: { snoozeMin: Number(e.target.value) } })} /></label>
                    <button className="tw-btn" onClick={() => run(t("/automation/reminders/run", {}), (r) => `${r.sent} reminder(s) sent`)}>Run check now</button>
                </div>
                <h3>Tracked leads</h3>
                <table className="tw-table"><thead><tr><th>Lead</th><th>Channel</th><th>Age</th><th>Status</th><th>Next</th></tr></thead><tbody>
                    {info.tracked.length === 0 && <tr><td colSpan={5} className="tw-empty">No channel posts yet.</td></tr>}
                    {info.tracked.map((x) => <tr key={x.leadId + x.channelName}><td>{x.title}</td><td>{x.channelName}</td><td>{dur(x.ageMin)}</td>
                        <td>{x.stopped ? <Chip kind="ok">{x.stopped}</Chip> : x.snoozeUntil && new Date(x.snoozeUntil) > new Date() ? <Chip kind="warn">snoozed</Chip> : <Chip kind="blue">{x.sent.length} sent</Chip>}</td>
                        <td>{x.stopped ? "" : x.next ? `${x.next.action} in ${dur(Math.max(0, x.next.inMin))}` : "done"}</td></tr>)}
                </tbody></table>
            </div>

            <div className="tw-panel">
                <h2>Digest</h2>
                <div className="tw-row" style={{ gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                    <label className="tw-check"><input type="checkbox" checked={a.digest.enabled} onChange={(e) => save({ digest: { enabled: e.target.checked } })} /> Enabled</label>
                    <label>Hour <input className="tw-in" type="number" min={0} max={23} style={{ width: 60 }} defaultValue={a.digest.hour} onBlur={(e) => save({ digest: { hour: Number(e.target.value) } })} /></label>
                    <label>Channel <select className="tw-in" value={a.digest.channel} onChange={(e) => save({ digest: { channel: e.target.value, channelName: channels.find((c) => c.id === e.target.value)?.name ?? "" } })}><option value="">first enabled rule's channel</option>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</select></label>
                    <button className="tw-btn" onClick={() => t("/automation/digest/preview").then((r) => setPreview(r.text)).catch(onToast.err)}>Preview</button>
                    <button className="tw-btn" onClick={() => run(t("/automation/digest/send", {}), (r) => r.delivery?.status === "sent" ? "Digest sent" : `Failed: ${r.delivery?.error}`)}>Send now</button>
                    {preview && <span className="tw-sub">{preview}</span>}
                </div>
            </div>

            <div className="tw-panel">
                <h2>Pipedrive events → Slack</h2>
                <div className="tw-row" style={{ gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                    <label className="tw-check"><input type="checkbox" checked={a.events.poll.enabled} onChange={(e) => save({ events: { poll: { enabled: e.target.checked } } })} /> Poll Pipedrive (no public URL needed)</label>
                    <label>every <input className="tw-in" type="number" min={1} style={{ width: 60 }} defaultValue={a.events.poll.intervalMin} onBlur={(e) => save({ events: { poll: { intervalMin: Number(e.target.value) } } })} /> min</label>
                    <button className="tw-btn" onClick={() => run(t("/automation/poll", {}), (r) => r.baseline ? "Baseline captured; changes from now on will be announced" : `${r.events} event(s), ~${r.tokens} tokens`)}>Poll now</button>
                    <button className="tw-btn" onClick={() => run(t("/automation/poll", { reset: true }), () => "Baseline reset")}>Reset baseline</button>
                </div>
                <h3>Event rules</h3>
                {evRules.map((r) => (
                    <div key={r.id} className="tw-panel" style={{ marginBottom: 8 }}>
                        <div className="tw-row" style={{ gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                            <label className="tw-check"><input type="checkbox" checked={r.enabled} onChange={(e) => patchEv(r.id, { enabled: e.target.checked })} /> <b>{r.name}</b></label>
                            <select className="tw-in" value={r.channel} onChange={(e) => patchEv(r.id, { channel: e.target.value, channelName: channels.find((c) => c.id === e.target.value)?.name ?? "" })}>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</select>
                            <label className="tw-check"><input type="checkbox" checked={r.mentionOwner} onChange={(e) => patchEv(r.id, { mentionOwner: e.target.checked })} /> mention owner</label>
                            <label className="tw-check"><input type="checkbox" checked={r.dmOwner} onChange={(e) => patchEv(r.id, { dmOwner: e.target.checked })} /> DM owner</label>
                            <label>scope <select className="tw-in" value={r.scope ?? "ours"} onChange={(e) => patchEv(r.id, { scope: e.target.value as "ours" | "all" })}><option value="ours">our leads/deals only</option><option value="all">whole account</option></select></label>
                            <label className="tw-check"><input type="checkbox" checked={r.thread} onChange={(e) => patchEv(r.id, { thread: e.target.checked })} /> thread under the lead's post</label>
                            <button className="tw-btn" onClick={() => save({ events: { rules: evRules.filter((x) => x.id !== r.id) } })}>Delete</button>
                        </div>
                        <div>{KINDS.map((k) => <label key={k} className="tw-check" style={{ marginRight: 10 }}><input type="checkbox" checked={r.kinds.includes(k)} onChange={(e) => patchEv(r.id, { kinds: e.target.checked ? [...r.kinds, k] : r.kinds.filter((x) => x !== k) })} />{k}</label>)}</div>
                    </div>))}
                <button className="tw-btn" disabled={!channels.length} onClick={() => save({ events: { rules: [...evRules, { id: crypto.randomUUID().slice(0, 8), name: `Event rule ${evRules.length + 1}`, enabled: true, kinds: ["lead.owner_changed", "lead.archived"], channel: channels[0]!.id, channelName: channels[0]!.name, mentionOwner: true, dmOwner: false, thread: true }] } })}>Add event rule</button>
                <h3>Webhook receiver (optional second transport)</h3>
                <p className="tw-sub">Pipedrive can only call a public https URL, so run a tunnel to this server and enter <code>https://&lt;tunnel&gt;/api/webhooks/pipedrive</code>. The tower registers lead, deal and note webhooks (v2) with HTTP basic auth. Polling keeps working either way; duplicates are dropped by event id.</p>
                <div className="tw-row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <input className="tw-in" style={{ width: 380 }} placeholder="https://your-tunnel.example/api/webhooks/pipedrive" value={url} onChange={(e) => setUrl(e.target.value)} />
                    <button className="tw-btn" disabled={!url} onClick={() => t("/automation/webhook/check", { url }).then((r) => setUrlMsg((r.reachable ? "✓ " : "✗ ") + r.detail)).catch((e) => setUrlMsg("✗ " + (e instanceof Error ? e.message : String(e))))}>Test URL</button>
                    <button className="tw-btn" disabled={!url} onClick={() => run(t("/automation/webhook/create", { url }), (r) => `Registered ${r.ids.length} webhooks`)}>Register</button>
                    <button className="tw-btn" disabled={!a.events.webhook.enabled} onClick={() => run(t("/automation/webhook/delete", {}), () => "Webhooks removed")}>Remove</button>
                    {a.events.webhook.enabled ? <Chip kind="ok">receiver on · {a.events.webhook.ids.length} subscriptions</Chip> : <Chip>receiver off</Chip>}
                </div>
                {urlMsg && <p className="tw-sub">{urlMsg}</p>}
                <h3>Recent events</h3>
                <table className="tw-table"><thead><tr><th>When</th><th>Event</th><th>Source</th><th>Posts</th><th>Note</th></tr></thead><tbody>
                    {info.events.length === 0 && <tr><td colSpan={5} className="tw-empty">Nothing received yet.</td></tr>}
                    {info.events.slice(0, 20).map((e, i) => <tr key={i}><td>{when(e.at)}</td><td>{e.kind} · {e.title}</td><td>{e.source}</td><td>{e.delivered}</td><td>{e.note}</td></tr>)}
                </tbody></table>
            </div>
        </div>
    )
}
