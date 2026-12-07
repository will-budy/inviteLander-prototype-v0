import { useEffect, useState } from "react"
import { api, type ServerConfig } from "./lib/api.ts"
import { effective, readSettings, writeSettings, type Settings } from "./lib/settings.ts"
import { copy } from "./content.ts"
import { DevConsole } from "./components/DevConsole.tsx"
import { LanderForm } from "./components/LanderForm.tsx"
import { Switcher } from "./components/Switcher.tsx"
import { Tower } from "./tower/Tower.tsx"
import { StatusPage } from "./components/StatusPage.tsx"

export function App() {
    const statusMatch = /^\/status\/([A-Za-z0-9_-]+)\/?$/.exec(window.location.pathname)
    if (statusMatch) return <><header className="nav"><a className="brand" href="/"><img src="/logo.png" alt="" width="36" height="36" /><span>Budy<b>II</b></span></a></header><StatusPage token={statusMatch[1]!} /></>
    return <Lander />
}

function Lander() {
    const [settings, setSettings] = useState<Settings>(() => readSettings())
    const [run, setRun] = useState(0) // bump to restart the form
    const [config, setConfig] = useState<ServerConfig | null>(null)
    const panels = new URLSearchParams(window.location.search).get("panel") !== "0" // ?panel=0 hides the prototype controls
    const [tower, setTower] = useState(() => new URLSearchParams(window.location.search).get("view") === "tower")
    const flip = () => { const u = new URL(window.location.href); tower ? u.searchParams.delete("view") : u.searchParams.set("view", "tower"); history.replaceState(null, "", u); setTower(!tower) }

    useEffect(() => { api<ServerConfig>("/config").then(setConfig).catch(() => setConfig(null)) }, [])
    const change = (s: Settings) => { writeSettings(s); setSettings(s); setRun((n) => n + 1) }

    return (
        <div className={panels && !tower ? "with-panels" : undefined}>
            <header className="nav">
                <a className="brand" href="/"><img src="/logo.png" alt="" width="36" height="36" /><span>Budy<b>II</b></span></a>
                <div className="nav-right">
                    <span className="proto-tag">Prototype v0</span>
                    {panels && <button className={`tower-toggle${tower ? " on" : ""}`} onClick={flip} aria-pressed={tower}>{tower ? "← Lander" : "Control tower"}</button>}
                </div>
            </header>
            {tower ? <Tower /> : <>
            <main className="lander">
                <section className="intro">
                    <p className="badge">{copy.badge}</p>
                    <h1>{copy.heading}</h1>
                    <p className="lede">{copy.lede}</p>
                    <ol className="steps">
                        {copy.steps.map((s, i) => <li key={s}><b>{String(i + 1).padStart(2, "0")}</b><p>{s}</p></li>)}
                    </ol>
                </section>
                <section className="card" id="invite" aria-label="Request an invite">
                    <LanderForm key={run} settings={effective(settings)} config={config} />
                </section>
            </main>
            {panels && <div className="panels"><Switcher settings={settings} onChange={change} onRestart={() => setRun((n) => n + 1)} /><DevConsole config={config} /></div>}
            </>}
        </div>
    )
}
