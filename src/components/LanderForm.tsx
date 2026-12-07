import { useEffect, useRef, useState } from "react"
import { FREE_MAIL, EMAIL, getQuestionSet, type Answers } from "../../shared/forms.ts"
import { copy } from "../content.ts"
import { api, ApiError, type ServerConfig } from "../lib/api.ts"
import type { FormSettings } from "../lib/settings.ts"
import { FormStyle } from "./fields.tsx"
import { Questions } from "./Questions.tsx"
import { CodeStep, PhoneStep } from "./Verify.tsx"
import { mountCaptcha } from "../lib/captcha.ts"
import { track } from "../lib/analytics.ts"

type Phase = "phone" | "code" | "questions" | "done"

/* The flow is the same in every variant; settings only reorder it ("Phone first/last") and change how the
   questions render. Submission happens when the last phase completes. */
export function LanderForm({ settings, config }: { settings: FormSettings; config: ServerConfig | null }) {
    const set = getQuestionSet(settings.questionSet)!
    const needsVerify = set.verifyPhone !== false // Senior Living: no phone verification, posts to /api/lead
    const order: Phase[] = !needsVerify ? ["questions"] : settings.verify === "first" ? ["phone", "code", "questions"] : ["questions", "phone", "code"]
    const [phase, setPhase] = useState<Phase>(order[0])
    const [phone, setPhone] = useState("")
    const [token, setToken] = useState("")
    const [answers, setAnswers] = useState<Answers>({})
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const [serverErrors, setServerErrors] = useState<Record<string, string>>()
    const [honeypot, setHoneypot] = useState("") // bots fill this; people never see it
    const [statusToken, setStatusToken] = useState("")
    const captchaEl = useRef<HTMLDivElement>(null)
    useEffect(() => { track(set.id, "view") }, [set.id])
    useEffect(() => { if (phase !== "done") track(set.id, phase) ; else track(set.id, "done") }, [phase])
    useEffect(() => { if (config?.captcha) mountCaptcha(captchaEl.current ?? document.createElement("div"), config.captcha) }, [config?.captcha?.provider])

    async function submit(tok: string, ans: Answers) {
        setBusy(true); setError(""); setServerErrors(undefined)
        const meta = { layout: settings.layout, choiceStyle: settings.choiceStyle, verify: settings.verify }
        try {
            const res = needsVerify ? await api<{ status?: string }>("/submit", { phone, token: tok, questionSet: set.id, answers: ans, meta }) : await api<{ status?: string }>("/lead", { questionSet: set.id, answers: ans, meta, website: honeypot })
            setStatusToken(res.status ?? ""); track(set.id, "submit")
            setPhase("done")
        } catch (x) {
            if (x instanceof ApiError && x.status === 422) { setServerErrors(x.fields); setPhase("questions") }
            else if (x instanceof ApiError && x.status === 401) { setToken(""); setError("Your verification expired. Please verify your number again."); setPhase("phone") }
            else if (x instanceof ApiError && x.code === "rate_limited") setError("Too many attempts. Please try again later.")
            else { setError("Something went wrong. Please try again."); track(set.id, "error", x instanceof ApiError ? x.code : "unknown") }
        } finally { setBusy(false) }
    }

    const verified = (tok: string) => {
        setToken(tok)
        if (order[order.length - 1] === "code") void submit(tok, answers) // phone last: that completes the flow
        else setPhase("questions")
    }
    const questionsDone = (a: Answers) => {
        setAnswers(a)
        if (!needsVerify || settings.verify === "first") void submit(token, a)
        else setPhase("phone")
    }

    return (
        <FormStyle.Provider value={{ marks: !!set.requiredMarks }}>
        <div className="flow" data-phase={phase} onFocusCapture={(e) => { track(set.id, "start"); const el = e.target as HTMLElement, q = el.closest("[data-qid]")?.getAttribute("data-qid") ?? (/^q-/.test(el.id) ? el.id.slice(2) : null); if (q) track(set.id, "question", q) }}>
            {error && <p className="flow-err" role="alert">{error}</p>}
            {config?.captcha?.provider === "turnstile" && phase !== "done" && <div ref={captchaEl} className="captcha" />}
            {phase === "phone" && <PhoneStep autoFocus={settings.verify === "first"} onSent={(p) => { setPhone(p); setError(""); setPhase("code") }} />}
            {phase === "code" && <CodeStep phone={phone} testCode={config?.testCode} onVerified={verified} onBack={() => setPhase("phone")} />}
            {phase === "questions" && (
                <Questions key={set.id + settings.layout + settings.choiceStyle} set={set} layout={settings.layout} choiceStyle={settings.choiceStyle}
                    initial={answers} busy={busy} serverErrors={serverErrors} submitLabel={!needsVerify ? "Submit" : settings.verify === "first" ? "Submit request" : "Continue"} onDone={questionsDone} />
            )}
            {!needsVerify && phase === "questions" && (
                <input className="hp" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
            )}
            {phase === "done" && <Done phone={phone} token={token} statusToken={statusToken} senior={set.track === "senior-living"} askContact={needsVerify && !set.fields.some((f) => f.id === "fullName" || f.id === "workEmail")} />}
        </div>
        </FormStyle.Provider>
    )
}

function Done({ phone, token, askContact, senior, statusToken }: { phone: string; token: string; askContact: boolean; senior: boolean; statusToken: string }) {
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [err, setErr] = useState("")
    const [state, setState] = useState<"idle" | "busy" | "saved">("idle")

    async function save(e: React.FormEvent) {
        e.preventDefault()
        const n = name.trim(), m = email.trim()
        if (!n && !m) return setState("saved")
        if (m && !EMAIL.test(m)) return setErr("Please enter a valid email.")
        if (m && FREE_MAIL.test(m)) return setErr("Please use your work email, not a personal one like Gmail.")
        setState("busy"); setErr("")
        try { await api("/extra", { phone, token, name: n, email: m }); setState("saved") }
        catch { setState("idle"); setErr("Something went wrong. Please try again.") }
    }
    return (
        <div className="done" tabIndex={-1}>
            <div className="mark">Received</div>
            <p className="thanks">{senior ? copy.senior.thanks : copy.thanks}</p>
            <p className="sub">{senior ? copy.senior.thanksSub : copy.thanksSub}</p>
            {statusToken && <p className="hint"><a href={`/status/${statusToken}`}>Track your request</a> — bookmark this link to see where it stands.</p>}
            {askContact && state !== "saved" && (
                <form className="qs" noValidate onSubmit={save}>
                    <p className="q-help">Optional — add your name and work email so we know who to look for.</p>
                    <div className="q"><label className="q-head" htmlFor="x-name"><span className="q-label">Name</span></label><input id="x-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
                    <div className="q"><label className="q-head" htmlFor="x-email"><span className="q-label">Work email</span></label><input id="x-email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr("") }} autoComplete="email" /></div>
                    <p className="q-err" role="alert" hidden={!err}>{err}</p>
                    <button className={`btn${state === "busy" ? " is-busy" : ""}`} type="submit" disabled={state === "busy"}>Save details</button>
                </form>
            )}
            {askContact && state === "saved" && <p className="hint">Details saved.</p>}
        </div>
    )
}
