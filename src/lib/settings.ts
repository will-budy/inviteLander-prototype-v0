import { INVITE_SETS } from "../../shared/forms.ts"

/* The prototype's "versions": every axis is a toggle in the panel and a URL parameter, so a variant is a shareable link. */
export type Layout = "stepped" | "single" | "pages"
export type ChoiceStyle = "dropdown" | "cards" | "chips" | "list"
export type VerifyTiming = "first" | "last" | "none"
export type Variant = "A" | "B" | "C" | "D" | "E"

export type Settings = {
    questionSet: string
    layout: Layout
    choiceStyle: ChoiceStyle
    verify: VerifyTiming
    /** Budy for Senior Living mode: locks the four axes above and uses the A–D presets instead. */
    senior: boolean
    variant: Variant
}

export const DEFAULTS: Settings = { questionSet: "qualifier", layout: "stepped", choiceStyle: "cards", verify: "first", senior: false, variant: "A" }

type Opt<T extends string> = { value: T; label: string; hint: string }

// "pages" is only reachable through the Senior Living presets, so it is not in the picker list.
export const LAYOUTS: Opt<Exclude<Layout, "pages">>[] = [
    { value: "stepped", label: "One at a time", hint: "A question per screen" },
    { value: "single", label: "One page", hint: "All questions together" },
]
export const CHOICE_STYLES: Opt<ChoiceStyle>[] = [
    { value: "dropdown", label: "Dropdown", hint: "Select / checklist menu" },
    { value: "cards", label: "Cards", hint: "Large tap targets" },
    { value: "chips", label: "Chips", hint: "Compact pills" },
    { value: "list", label: "Classic list", hint: "Plain radios and checkboxes" },
]
export const VERIFY_TIMINGS: Opt<Exclude<VerifyTiming, "none">>[] = [
    { value: "first", label: "Phone first", hint: "Verify, then questions" },
    { value: "last", label: "Phone last", hint: "Questions, then verify" },
]

/* Budy for Senior Living presets. A–C ask one question at a time with a different control style;
   D mirrors the original discovery-call form: two pages with Back/Next and classic radios/checkboxes.
   E is D plus a third page of extra data collection. */
export const SENIOR_VARIANTS: (Opt<Variant> & { questionSet: string; layout: Layout; choiceStyle: ChoiceStyle })[] = [
    { value: "A", label: "A", hint: "One at a time · dropdown", questionSet: "senior-living", layout: "stepped", choiceStyle: "dropdown" },
    { value: "B", label: "B", hint: "One at a time · cards", questionSet: "senior-living", layout: "stepped", choiceStyle: "cards" },
    { value: "C", label: "C", hint: "One at a time · chips", questionSet: "senior-living", layout: "stepped", choiceStyle: "chips" },
    { value: "D", label: "D", hint: "Two pages (contact details, then questions) · classic list. Closest to the original form.", questionSet: "senior-living", layout: "pages", choiceStyle: "list" },
    { value: "E", label: "E", hint: "D plus a third page, \"Last questions!\": what they'd hand an AI teammate, team size, and what inspired them.", questionSet: "senior-living-extended", layout: "pages", choiceStyle: "list" },
]

export type FormSettings = Pick<Settings, "questionSet" | "layout" | "choiceStyle" | "verify">

/** What the form actually renders: Senior Living ignores the four free axes and takes its preset. */
export function effective(s: Settings): FormSettings {
    if (!s.senior) return { questionSet: s.questionSet, layout: s.layout, choiceStyle: s.choiceStyle, verify: s.verify }
    const v = SENIOR_VARIANTS.find((x) => x.value === s.variant) ?? SENIOR_VARIANTS[0]
    return { questionSet: v.questionSet, layout: v.layout, choiceStyle: v.choiceStyle, verify: "none" }
}

const pick = <T extends string>(v: string | null | undefined, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)

export function readSettings(search = window.location.search): Settings {
    const q = new URLSearchParams(search)
    let saved: Partial<Record<keyof Settings, string | boolean>> = {}
    try { saved = JSON.parse(localStorage.getItem("invite-lander-settings") ?? "{}") } catch { /* storage unavailable */ }
    const get = (k: string, s: keyof Settings) => q.get(k) ?? (saved[s] as string | undefined)
    const senior = q.has("senior") ? q.get("senior") === "1" : saved.senior === true
    return {
        questionSet: pick(get("set", "questionSet"), INVITE_SETS.map((s) => s.id), DEFAULTS.questionSet),
        layout: pick(get("layout", "layout"), LAYOUTS.map((o) => o.value), "stepped"),
        choiceStyle: pick(get("style", "choiceStyle"), CHOICE_STYLES.map((o) => o.value), DEFAULTS.choiceStyle),
        verify: pick(get("verify", "verify"), VERIFY_TIMINGS.map((o) => o.value), "first"),
        senior,
        variant: pick(get("v", "variant"), SENIOR_VARIANTS.map((o) => o.value), DEFAULTS.variant),
    }
}

export function writeSettings(s: Settings) {
    const q = new URLSearchParams(window.location.search)
    q.set("set", s.questionSet); q.set("layout", s.layout); q.set("style", s.choiceStyle); q.set("verify", s.verify)
    q.set("senior", s.senior ? "1" : "0"); q.set("v", s.variant)
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`)
    try { localStorage.setItem("invite-lander-settings", JSON.stringify(s)) } catch { /* storage unavailable */ }
}
