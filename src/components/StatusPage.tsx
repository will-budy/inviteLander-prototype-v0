import { useEffect, useState } from "react"
import { api } from "../lib/api.ts"

type S = { state: string; title: string; detail: string; createdAt: string; updatedAt: string }
const ORDER = ["requested", "claimed", "contacted", "invited", "activated"]

/** Requester-facing status page (/status/<token>): plain language, no personal data. */
export function StatusPage({ token }: { token: string }) {
    const [s, setS] = useState<S | null | undefined>(undefined)
    useEffect(() => { api<S>(`/status/${encodeURIComponent(token)}`).then(setS).catch(() => setS(null)) }, [token])
    const when = (x: string) => new Date(x).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" })
    return (
        <main className="lander" style={{ display: "block", maxWidth: 560, margin: "3rem auto" }}>
            <section className="card" aria-live="polite">
                {s === undefined && <p className="sub">Checking…</p>}
                {s === null && <><p className="thanks">We could not find that request.</p><p className="sub">Check the link, or <a href="/">start a new request</a>.</p></>}
                {s && <>
                    <div className="mark">Request status</div>
                    <h1 className="thanks" style={{ fontSize: "1.6rem" }}>{s.title}</h1>
                    <p className="sub">{s.detail}</p>
                    {ORDER.includes(s.state) && <ol className="steps" aria-label="Progress">{ORDER.map((k, i) => <li key={k} style={{ opacity: i <= ORDER.indexOf(s.state) ? 1 : 0.4 }}><b>{String(i + 1).padStart(2, "0")}</b><p>{k === "requested" ? "Received" : k === "claimed" ? "Picked up" : k === "contacted" ? "Reached out" : k === "invited" ? "Invite sent" : "You're in"}</p></li>)}</ol>}
                    <p className="hint">Requested {when(s.createdAt)} · updated {when(s.updatedAt)}</p>
                </>}
            </section>
        </main>
    )
}
