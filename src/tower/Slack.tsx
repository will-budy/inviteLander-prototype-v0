import { useCallback, useEffect, useMemo, useState } from "react"
import { Chip, t, when, type Delivery, type Rule, type SlackView, type Template } from "./shared.tsx"

type Toasts = { ok: (m: string) => void; err: (e: unknown) => void }
type Channel = { id: string; name: string; is_private: boolean; is_member: boolean }
const origin = typeof location === "undefined" ? "https://YOUR-PUBLIC-URL" : location.origin
const MANIFEST = JSON.stringify({
    display_information: { name: "Budy Control Tower" },
    features: { bot_user: { display_name: "Budy Tower", always_online: false } },
    oauth_config: { scopes: { bot: ["chat:write", "channels:read", "groups:read", "channels:join", "users:read", "users:read.email", "im:write"], user: [] }, redirect_urls: [`${origin}/api/slack/oauth/callback`, `${origin}/api/auth/callback`] },
    settings: { interactivity: { is_enabled: true, request_url: `${origin}/api/slack/interactivity` }, socket_mode_enabled: true, org_deploy_enabled: false, token_rotation_enabled: false },
}, null, 2)

export function SlackTab({ slack, onToast, refresh }: { slack: SlackView; onToast: Toasts; refresh: () => void }) {
    if (!slack.connected) return <SlackConnect onToast={onToast} refresh={refresh} />
    return <SlackManage slack={slack} onToast={onToast} refresh={refresh} />
}

function SlackConnect({ onToast, refresh }: { onToast: Toasts; refresh: () => void }) {
    const [bot, setBot] = useState(""); const [app, setApp] = useState(""); const [sign, setSign] = useState(""); const [remember, setRemember] = useState(false); const [busy, setBusy] = useState(false); const [showManifest, setShowManifest] = useState(false)
    const go = async (demo: boolean) => { setBusy(true); try { await t("/slack/connect", demo ? { demo: true } : { botToken: bot, appToken: app || undefined, signingSecret: sign || undefined, remember }); onToast.ok("Slack connected"); refresh() } catch (e) { onToast.err(e) } finally { setBusy(false) } }
    return (
        <div className="tw-panel tw-narrow">
            <h2>Connect Slack</h2>
            <p className="tw-sub">Create a Slack app (from the manifest below), install it to your workspace, then paste its tokens. Tokens stay on this machine's server; the browser never sees them again.</p>
            <label className="tw-f">Bot token<input className="tw-in" type="password" autoComplete="off" placeholder="xoxb-…" value={bot} onChange={(e) => setBot(e.target.value)} /></label>
            <label className="tw-f">App-level token <span className="tw-sub">(optional; enables the Claim / Archive buttons locally via Socket Mode, no public URL needed. Scope: connections:write)</span><input className="tw-in" type="password" autoComplete="off" placeholder="xapp-…" value={app} onChange={(e) => setApp(e.target.value)} /></label>
            <label className="tw-f">Signing secret <span className="tw-sub">(optional; verifies button clicks sent to <code>/api/slack/interactivity</code> when Socket Mode is not used. Slack app → Basic Information)</span><input className="tw-in" type="password" autoComplete="off" placeholder="signing secret" value={sign} onChange={(e) => setSign(e.target.value)} /></label>
            <label className="tw-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember on this machine (writes <code>.data/tower.json</code>, git-ignored)</label>
            <div className="tw-row"><button className="tw-btn primary" disabled={busy || !bot} onClick={() => go(false)}>{busy ? "Checking…" : "Test & connect"}</button><button className="tw-btn" disabled={busy} onClick={() => go(true)}>Use demo workspace</button><button className="tw-btn" onClick={() => setShowManifest((s) => !s)}>{showManifest ? "Hide" : "Show"} app manifest</button></div>
            {showManifest && <><pre className="tw-pre">{MANIFEST}</pre><button className="tw-btn" onClick={() => navigator.clipboard.writeText(MANIFEST).then(() => onToast.ok("Manifest copied"))}>Copy manifest</button><p className="tw-sub">After creating the app: install it, copy the Bot token (xoxb-), and generate an App-level token with <code>connections:write</code> (xapp-). Invite the bot to private channels; public ones are joined automatically.</p></>}
        </div>
    )
}

function SlackManage({ slack, onToast, refresh }: { slack: SlackView; onToast: Toasts; refresh: () => void }) {
    const [channels, setChannels] = useState<Channel[]>([])
    const [rules, setRules] = useState<Rule[]>(slack.rules); const [templates, setTemplates] = useState<Template[]>(slack.templates)
    const [fields, setFields] = useState<{ id: string; label: string }[]>([]); const [tplId, setTplId] = useState(slack.templates[0]?.id ?? "")
    const [preview, setPreview] = useState<any>(null); const [defCh, setDefCh] = useState("")
    const [deliveries, setDeliveries] = useState<Delivery[]>([]); const [feed, setFeed] = useState<any>(null)
    const tpl = templates.find((x) => x.id === tplId) ?? templates[0]
    const loadCh = useCallback(() => t("/slack/channels").then((r) => { setChannels(r.channels); setDefCh((d) => d || r.channels.find((c: Channel) => c.name === "leads")?.id || r.channels[0]?.id || "") }).catch(onToast.err), [])
    const loadDel = useCallback(() => t("/slack/deliveries").then((r) => setDeliveries(r.deliveries)).catch(() => undefined), [])
    useEffect(() => { void loadCh(); void loadDel(); t("/slack/config").then((c) => setFields(c.fields)) }, [])
    useEffect(() => { if (slack.demo) t("/slack/demo-feed").then(setFeed).catch(() => undefined) }, [deliveries, slack.demo])
    useEffect(() => { if (tpl) t("/slack/preview", { template: tpl, track: tpl.id.startsWith("senior") ? "senior-living" : "invite" }).then(setPreview).catch(() => undefined) }, [tpl])

    const defRule = rules.find((r) => r.id === "default-leads")
    const saveRules = async (next: Rule[]) => { setRules(next); try { await t("/slack/rules", { rules: next }); refresh() } catch (e) { onToast.err(e) } }
    const saveTemplates = async (next: Template[]) => { setTemplates(next); try { await t("/slack/templates", { templates: next }) } catch (e) { onToast.err(e) } }
    const patchTpl = (p: Partial<Template>) => saveTemplates(templates.map((x) => (x.id === tpl!.id ? { ...x, ...p } : x)))
    const chName = (id: string) => channels.find((c) => c.id === id)?.name ?? id

    const enableDefault = async () => { try { const r = await t("/slack/default-channel", { channel: defCh }); setRules((rs) => [r.rule, ...rs.filter((x) => x.id !== r.rule.id)]); onToast.ok(`New requests now post to #${r.rule.channelName}`); refresh() } catch (e) { onToast.err(e) } }
    const sendTest = async (channel: string) => { try { const r = await t("/slack/test", { channel, templateId: tpl!.id }); r.delivery.status === "sent" ? onToast.ok("Test sent") : onToast.err(`Slack: ${r.delivery.error}`); void loadDel() } catch (e) { onToast.err(e) } }
    const retry = async (id: string) => { try { const r = await t("/slack/deliveries/retry", { id }); r.delivery.status === "sent" ? onToast.ok("Delivered") : onToast.err(`Still failing: ${r.delivery.error}`); void loadDel() } catch (e) { onToast.err(e) } }
    const click = async (id: string, action: string, user: string) => { try { await t("/slack/simulate-click", { id, action, user }); onToast.ok("Click handled"); void loadDel() } catch (e) { onToast.err(e) } }
    const blocks: any[] = preview?.blocks ?? []

    return (
        <div className="tw-slack">
            <section className="tw-panel">
                <div className="tw-panel-h"><h3>Workspace</h3><Chip kind="ok">{slack.demo ? "demo workspace" : slack.team}</Chip>
                    <Chip kind={slack.buttons === "connected" ? "ok" : slack.buttonsConfigured ? "warn" : "mute"}>buttons: {slack.demo ? "simulated" : slack.buttonsConfigured ? slack.buttons : "no app token"}</Chip>
                    {slack.socketError && <span className="tw-sub">{slack.socketError}</span>}
                    <span className="tw-grow" /><button className="tw-btn" onClick={() => t("/slack/disconnect", {}).then(refresh)}>Disconnect</button></div>
                <div className="tw-row"><b>Auto-post to a leads channel</b>
                    <select className="tw-in" value={defCh} onChange={(e) => setDefCh(e.target.value)}>{channels.map((c) => <option key={c.id} value={c.id}>{c.is_private ? "🔒 " : "#"}{c.name}{c.is_member ? "" : " (will join)"}</option>)}</select>
                    <button className="tw-btn primary" onClick={enableDefault}>{defRule ? "Change channel" : "Turn on"}</button>
                    {defRule && <Chip kind={defRule.enabled ? "ok" : "warn"}>{defRule.enabled ? `on → #${chName(defRule.channel)}` : "paused"}</Chip>}
                    <button className="tw-btn" onClick={() => void loadCh()}>Reload channels</button></div>
                <p className="tw-sub">Every new request from the lander posts there using the template for its track. Add more rules below for other channels (e.g. verified invites → #sales).</p>
            </section>

            <section className="tw-panel">
                <div className="tw-panel-h"><h3>Rules</h3><span className="tw-grow" /><button className="tw-btn" onClick={() => saveRules([...rules, { id: crypto.randomUUID().slice(0, 8), name: "New rule", enabled: false, events: ["new"], tracks: [], verifiedOnly: false, channel: channels[0]?.id ?? "", channelName: channels[0]?.name ?? "", templateId: "auto" }])}>+ Add rule</button></div>
                <table className="tw-table"><thead><tr><th>On</th><th>Name</th><th>When</th><th>Tracks</th><th>Verified only</th><th>Channel</th><th>Template</th><th /></tr></thead><tbody>
                    {rules.map((r) => { const up = (p: Partial<Rule>) => saveRules(rules.map((x) => (x.id === r.id ? { ...x, ...p } : x))); return (
                        <tr key={r.id}>
                            <td><input type="checkbox" checked={r.enabled} onChange={(e) => up({ enabled: e.target.checked })} aria-label={`Enable ${r.name}`} /></td>
                            <td><input className="tw-in" value={r.name} onChange={(e) => setRules(rules.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))} onBlur={() => saveRules(rules)} /></td>
                            <td>{(["new", "updated"] as const).map((ev) => <label key={ev} className="tw-check"><input type="checkbox" checked={r.events.includes(ev)} onChange={(e) => up({ events: e.target.checked ? [...r.events, ev] : r.events.filter((x) => x !== ev) })} />{ev}</label>)}</td>
                            <td>{(["invite", "senior-living"] as const).map((tr) => <label key={tr} className="tw-check"><input type="checkbox" checked={r.tracks.includes(tr)} onChange={(e) => up({ tracks: e.target.checked ? [...r.tracks, tr] : r.tracks.filter((x) => x !== tr) })} />{tr === "invite" ? "Invite" : "Senior"}</label>)}<span className="tw-sub">{r.tracks.length ? "" : "all"}</span></td>
                            <td><input type="checkbox" checked={r.verifiedOnly} onChange={(e) => up({ verifiedOnly: e.target.checked })} /></td>
                            <td><select className="tw-in" value={r.channel} onChange={(e) => up({ channel: e.target.value, channelName: chName(e.target.value) })}>{!channels.some((c) => c.id === r.channel) && <option value={r.channel}>{r.channelName || r.channel}</option>}{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</select></td>
                            <td><select className="tw-in" value={r.templateId} onChange={(e) => up({ templateId: e.target.value })}><option value="auto">Auto (by track)</option>{templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
                            <td><button className="tw-btn" onClick={() => saveRules(rules.filter((x) => x.id !== r.id))} aria-label="Delete rule">✕</button></td>
                        </tr>) })}
                    {!rules.length && <tr><td colSpan={8} className="tw-empty">No rules yet. Turn on auto-post above, or add one.</td></tr>}
                </tbody></table>
                <p className="tw-sub">Rules apply to requests submitted through this lander. Leads created or changed inside Pipedrive need a Pipedrive webhook receiver (see the invite-webhooks-to-slack skill).</p>
            </section>

            {tpl && <section className="tw-panel">
                <div className="tw-panel-h"><h3>Message templates</h3><select className="tw-in" value={tpl.id} onChange={(e) => setTplId(e.target.value)}>{templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
                <div className="tw-two">
                    <div className="tw-form">
                        <label className="tw-f">Header (max 150)<input className="tw-in" maxLength={150} value={tpl.header} onChange={(e) => patchTpl({ header: e.target.value })} /></label>
                        <label className="tw-check"><input type="checkbox" checked={tpl.showContact} onChange={(e) => patchTpl({ showContact: e.target.checked })} /> Name, email, phone</label>
                        <label className="tw-check"><input type="checkbox" checked={tpl.showOwner} onChange={(e) => patchTpl({ showOwner: e.target.checked })} /> Owner</label>
                        <label className="tw-check"><input type="checkbox" checked={tpl.footer} onChange={(e) => patchTpl({ footer: e.target.checked })} /> Footer (track, verified, form)</label>
                        <b>Buttons</b>
                        {(["open", "claim", "archive"] as const).map((b) => <label key={b} className="tw-check"><input type="checkbox" checked={tpl.buttons.includes(b)} onChange={(e) => patchTpl({ buttons: e.target.checked ? [...tpl.buttons, b] : tpl.buttons.filter((x) => x !== b) })} />{b === "open" ? "Open in Pipedrive" : b === "claim" ? "Claim (sets owner to clicker)" : "Archive"}</label>)}
                        <b>Answer fields to include (max 10)</b>
                        <div className="tw-fieldgrid">{fields.map((f) => <label key={f.id} className="tw-check"><input type="checkbox" checked={tpl.fieldIds.includes(f.id)} onChange={(e) => patchTpl({ fieldIds: e.target.checked ? [...tpl.fieldIds, f.id].slice(0, 10) : tpl.fieldIds.filter((x) => x !== f.id) })} />{f.label}</label>)}</div>
                        <div className="tw-row"><select className="tw-in" id="tw-test-ch" defaultValue={defCh}>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</select><button className="tw-btn primary" onClick={() => sendTest((document.getElementById("tw-test-ch") as HTMLSelectElement).value)}>Send test</button></div>
                    </div>
                    <div className="tw-slackprev" aria-label="Preview"><SlackBlocks blocks={blocks} /></div>
                </div>
            </section>}

            <section className="tw-panel">
                <div className="tw-panel-h"><h3>Deliveries</h3><span className="tw-grow" /><button className="tw-btn" onClick={() => void loadDel()}>Refresh</button></div>
                <table className="tw-table"><thead><tr><th>When</th><th>Kind</th><th>Rule</th><th>Channel</th><th>Request</th><th>Status</th><th /></tr></thead><tbody>
                    {deliveries.slice(0, 40).map((d) => (
                        <tr key={d.id}><td className="tw-nowrap">{when(d.at)}</td><td>{d.kind === "action" && !d.purpose ? "action" : (d.purpose ?? "channel")}{d.threadTs ? " ↳" : ""}</td><td>{d.ruleName ?? "—"}</td><td>{d.channelName.startsWith("DM") || d.channelName.startsWith("(") ? d.channelName : `#${d.channelName}`}</td><td>{d.title}</td>
                            <td><Chip kind={d.status === "sent" ? "ok" : "err"}>{d.status}{d.attempts > 1 ? ` ×${d.attempts}` : ""}</Chip>{d.error && <span className="tw-sub"> {d.error}</span>}{d.note && <span className="tw-sub"> {d.note}</span>}{d.permalink && <> <a href={d.permalink} target="_blank" rel="noreferrer">view</a></>}</td>
                            <td className="tw-nowrap">{d.status === "failed" && d.kind === "message" && (!d.purpose || d.purpose === "channel") && <button className="tw-btn" onClick={() => retry(d.id)}>Retry</button>}
                                {slack.demo && d.kind === "message" && d.status === "sent" && d.leadId && <> <button className="tw-btn" onClick={() => click(d.id, "tower_claim", "U_JAE")}>Sim: Jae claims</button> <button className="tw-btn" onClick={() => click(d.id, "tower_claim", "U_GUEST")}>Sim: unknown user</button> <button className="tw-btn" onClick={() => click(d.id, "tower_archive", "U_WILL")}>Sim: archive</button></>}</td></tr>
                    ))}
                    {!deliveries.length && <tr><td colSpan={7} className="tw-empty">Nothing delivered yet. Submit the form (or "Send test").</td></tr>}
                </tbody></table>
            </section>

            {slack.demo && feed && <section className="tw-panel">
                <div className="tw-panel-h"><h3>Demo workspace feed</h3><span className="tw-sub">What Slack would show (newest first)</span></div>
                {feed.messages.slice(0, 5).map((m: any) => <div key={m.ts} className="tw-slackprev"><div className="tw-sub">#{m.channelName}{m.updated ? " · edited" : ""}</div><SlackBlocks blocks={m.blocks} /></div>)}
                {feed.ephemerals.slice(0, 3).map((e: any, i: number) => <p key={i} className="tw-sub">Only visible to {e.user}: {e.text}</p>)}
                {!feed.messages.length && <p className="tw-empty">No messages yet.</p>}
            </section>}
        </div>
    )
}

/** Minimal Block Kit renderer for previews (header, section, context, actions). Text is rendered as React nodes, never HTML. */
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
function Mrkdwn({ text }: { text: string }) {
    return <>{unesc(text).split("\n").map((line, i) => <div key={i}>{line.split(/(\*[^*]+\*|`[^`]+`)/).map((part, j) => part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <b key={j}>{part.slice(1, -1)}</b> : part.startsWith("`") && part.endsWith("`") && part.length > 2 ? <code key={j}>{part.slice(1, -1)}</code> : part)}</div>)}</>
}
export function SlackBlocks({ blocks }: { blocks: any[] }) {
    return <div>{blocks.map((b, i) => b.type === "header" ? <h4 key={i} className="sl-h">{b.text.text}</h4>
        : b.type === "section" ? <div key={i} className="sl-fields">{(b.fields ?? [{ text: b.text?.text ?? "" }]).map((f: any, j: number) => <div key={j}><Mrkdwn text={String(f.text)} /></div>)}</div>
        : b.type === "context" ? <div key={i} className="sl-ctx">{b.elements.map((e: any, j: number) => <span key={j}>{unesc(String(e.text)).replace(/`/g, "")}</span>)}</div>
        : b.type === "actions" ? <div key={i} className="sl-actions">{b.elements.map((e: any, j: number) => <span key={j} className={`sl-btn ${e.style ?? ""}`}>{e.text.text}</span>)}</div> : null)}</div>
}
