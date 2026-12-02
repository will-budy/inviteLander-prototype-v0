import { QUESTION_SETS } from "../../shared/forms.ts"

/* The prototype's "versions": every axis is a toggle in the panel and a URL parameter, so a variant is a shareable link. */
export type Layout = "stepped" | "single"
export type ChoiceStyle = "dropdown" | "cards" | "chips"
export type VerifyTiming = "first" | "last"
export type Settings = { questionSet: string; layout: Layout; choiceStyle: ChoiceStyle; verify: VerifyTiming }

export const DEFAULTS: Settings = { questionSet: "qualifier", layout: "stepped", choiceStyle: "cards", verify: "first" }

export const LAYOUTS: { value: Layout; label: string; hint: string }[] = [
    { value: "stepped", label: "One at a time", hint: "A question per screen" },
    { value: "single", label: "One page", hint: "All questions together" },
]
export const CHOICE_STYLES: { value: ChoiceStyle; label: string; hint: string }[] = [
    { value: "dropdown", label: "Dropdown", hint: "Select / checklist menu" },
    { value: "cards", label: "Cards", hint: "Large tap targets" },
    { value: "chips", label: "Chips", hint: "Compact pills" },
]
export const VERIFY_TIMINGS: { value: VerifyTiming; label: string; hint: string }[] = [
    { value: "first", label: "Phone first", hint: "Verify, then questions" },
    { value: "last", label: "Phone last", hint: "Questions, then verify" },
]

const pick = <T extends string>(v: string | null | undefined, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)

export function readSettings(search = window.location.search): Settings {
    const q = new URLSearchParams(search)
    let saved: Partial<Settings> = {}
    try { saved = JSON.parse(localStorage.getItem("invite-lander-settings") ?? "{}") } catch { /* storage unavailable */ }
    const get = (k: string, s: keyof Settings) => q.get(k) ?? (saved[s] as string | undefined)
    return {
        questionSet: pick(get("set", "questionSet"), QUESTION_SETS.map((s) => s.id), DEFAULTS.questionSet),
        layout: pick(get("layout", "layout"), LAYOUTS.map((o) => o.value), DEFAULTS.layout),
        choiceStyle: pick(get("style", "choiceStyle"), CHOICE_STYLES.map((o) => o.value), DEFAULTS.choiceStyle),
        verify: pick(get("verify", "verify"), VERIFY_TIMINGS.map((o) => o.value), DEFAULTS.verify),
    }
}

export function writeSettings(s: Settings) {
    const q = new URLSearchParams(window.location.search)
    q.set("set", s.questionSet); q.set("layout", s.layout); q.set("style", s.choiceStyle); q.set("verify", s.verify)
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`)
    try { localStorage.setItem("invite-lander-settings", JSON.stringify(s)) } catch { /* storage unavailable */ }
}
