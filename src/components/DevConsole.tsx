import { useEffect, useState } from "react"
import { api, type OutboxEvent, type ServerConfig } from "../lib/api.ts"

/* Shows what the fake providers "sent": the text message, the Pipedrive record, the Slack post. Dev routes only. */
export function DevConsole({ config }: { config: ServerConfig | null }) {
    const [events, setEvents] = useState<OutboxEvent[]>([])
    const [open, setOpen] = useState(true)
    useEffect(() => {
        if (!config?.devRoutes) return
        let alive = true
        const tick = () => api<{ events: OutboxEvent[] }>("/dev/outbox").then((r) => alive && setEvents(r.events)).catch(() => {})
        void tick()
        const t = window.setInterval(tick, 1500)
        return () => { alive = false; window.clearInterval(t) }
    }, [config?.devRoutes])

    if (!config) return <aside className="devcon"><p className="dc-status">API not reachable — run <code>npm run dev</code> (starts web and API).</p></aside>
    const m = config.modes
    return (
        <aside className="devcon">
            <button className="sw-toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide dev console ✕" : "Dev console ▤"}</button>
            {open && <>
                <p className="dc-status">SMS <b className={m.sms}>{m.sms}</b> · CRM <b className={m.crm}>{m.crm}</b> · Slack <b className={m.notify}>{m.notify}</b></p>
                {config.devRoutes && <>
                    <button className="sw-restart" type="button" onClick={() => api("/dev/reset", {}).then(() => setEvents([]))}>Clear</button>
                    {events.length === 0 && <p className="dc-empty">Nothing sent yet. Submit the form to see the text, CRM record and Slack message here.</p>}
                    <ol className="dc-list">
                        {events.map((e, i) => (
                            <li key={e.at + i} className={e.kind}>
                                <span className="dc-kind">{e.kind}</span>
                                <strong>{e.summary}</strong>
                                <pre>{e.detail}</pre>
                            </li>
                        ))}
                    </ol>
                </>}
            </>}
        </aside>
    )
}
