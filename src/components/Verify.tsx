import { useEffect, useRef, useState } from "react"
import { COUNTRIES, complete, digits, pretty } from "../../shared/phone.ts"
import { api, ApiError } from "../lib/api.ts"
import { copy } from "../content.ts"

/* Phone → code. The number sends itself once complete; the code checks itself on the sixth digit.
   verifyCode returns a short-lived token that the later submit carries (see docs/ARCHITECTURE.md). */

export function PhoneStep({ onSent, autoFocus }: { onSent: (e164: string) => void; autoFocus?: boolean }) {
    const [cc, setCc] = useState(0)
    const [value, setValue] = useState("")
    const [err, setErr] = useState("")
    const [busy, setBusy] = useState(false)
    const sentFor = useRef("")
    const form = useRef<HTMLFormElement>(null)
    const country = COUNTRIES[cc]

    function typed(raw: string, c = country, ci = cc) {
        const d = digits(raw, c)
        setValue(pretty(d, c)); setErr("")
        if (d.length < c[3]) { sentFor.current = ""; return }
        if (sentFor.current === ci + ":" + d) return
        sentFor.current = ci + ":" + d
        window.setTimeout(() => form.current?.requestSubmit(), 0)
    }
    async function submit(e: React.FormEvent) {
        e.preventDefault()
        const d = digits(value, country)
        if (!complete(d, country)) return setErr(d.length < country[3] ? "Please enter your full mobile number." : "That doesn’t look like a mobile number. Please check it.")
        setBusy(true)
        try { await api("/send-code", { phone: "+" + country[2] + d }); onSent("+" + country[2] + d) }
        catch (x) { setErr(x instanceof ApiError && x.code === "rate_limited" ? "Too many attempts. Please try again later." : "We couldn’t send a code to that number. Please check it and try again.") }
        finally { setBusy(false) }
    }
    return (
        <form ref={form} className="qs" noValidate onSubmit={submit}>
            <div className="q">
                <label className="q-head" htmlFor="phone"><span className="q-label">Your mobile number</span></label>
                <div className="phone">
                    <label className="cc"><span aria-hidden="true">{country[0]} +{country[2]}</span>
                        <select aria-label="Country code" value={cc} onChange={(e) => { const ci = Number(e.target.value); setCc(ci); sentFor.current = ""; typed(value, COUNTRIES[ci], ci) }}>
                            {COUNTRIES.map((c, i) => <option key={c[1]} value={i}>{c[0]} {c[1]} (+{c[2]})</option>)}
                        </select>
                    </label>
                    <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" autoFocus={autoFocus} placeholder={country[5]} value={value} onChange={(e) => typed(e.target.value)} />
                </div>
                <p className="q-err" role="alert" hidden={!err}>{err}</p>
            </div>
            <button className={`btn${busy ? " is-busy" : ""}`} type="submit" disabled={busy}>Text me a code</button>
            <p className="consent">{copy.consent}</p>
        </form>
    )
}

export function CodeStep({ phone, testCode, onVerified, onBack }: { phone: string; testCode?: string; onVerified: (token: string) => void; onBack: () => void }) {
    const [code, setCode] = useState("")
    const [err, setErr] = useState("")
    const [state, setState] = useState<"idle" | "checking" | "ok">("idle")
    const [wait, setWait] = useState(30)
    const input = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (wait <= 0) return
        const t = window.setTimeout(() => setWait(wait - 1), 1000)
        return () => window.clearTimeout(t)
    }, [wait])

    async function check(value: string) {
        setState("checking"); setErr("")
        try { const r = await api<{ token: string }>("/verify-code", { phone, code: value }); setState("ok"); onVerified(r.token) }
        catch (x) {
            setState("idle"); setCode("")
            setErr(x instanceof ApiError && x.code === "rate_limited" ? "Too many attempts. Please try again later." : "That code didn’t match. Check the text and try again.")
            input.current?.focus()
        }
    }
    async function resend() {
        setErr("")
        try { await api("/send-code", { phone }); setWait(30) } catch { setErr("Couldn’t resend just now. Try again in a moment.") }
    }
    return (
        <form className="qs" noValidate onSubmit={(e) => { e.preventDefault(); if (/^\d{6}$/.test(code)) void check(code); else setErr("Enter the 6-digit code from the text.") }}>
            <div className="q">
                <label className="q-head" htmlFor="code"><span className="q-label">{state === "ok" ? "Number verified ✓" : state === "checking" ? "Checking…" : "Verify your number"}</span>
                    <span className="q-help">Code sent to {phone}</span></label>
                <input id="code" ref={input} className="otp" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" maxLength={6} autoFocus
                    value={code} disabled={state !== "idle"} placeholder="••••••" aria-label="6-digit code"
                    onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); setErr(""); if (v.length === 6) void check(v) }} />
                <p className="q-err" role="alert" hidden={!err}>{err}</p>
                {testCode && <p className="hint">Fake SMS mode: use <b>{testCode}</b>.</p>}
            </div>
            <div className="row">
                <button className="btn ghost" type="button" onClick={onBack}>Change number</button>
                <button className="btn ghost" type="button" disabled={wait > 0} onClick={resend}>{wait > 0 ? `Resend in ${wait}s` : "Resend code"}</button>
            </div>
        </form>
    )
}
