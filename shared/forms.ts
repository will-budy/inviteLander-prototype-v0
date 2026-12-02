/* The questions asked on the lander, as data. The page renders from this and the API validates against it,
   so "what we ask" is changed in one place. Each question set is one "information requested" variant. */

export type Option = { value: string; label: string; hint?: string }
type Base = { id: string; label: string; help?: string; required: boolean }
export type TextField = Base & { type: "text" | "email" | "longtext" | "linkedin"; placeholder?: string; maxLength?: number }
export type ChoiceField = Base & { type: "choice"; multiple: boolean; options: Option[]; max?: number }
export type Field = TextField | ChoiceField
export type AnswerValue = string | string[]
export type Answers = Record<string, AnswerValue>
export type QuestionSet = { id: string; label: string; description: string; fields: Field[] }

export const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|mac|proton|protonmail|pm|gmx|mail|yandex|zoho|hey|fastmail|tutanota|rediffmail)\.[a-z.]+$/i
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const ROLE: Option[] = [
    { value: "founder", label: "Founder / CEO" },
    { value: "exec", label: "Senior executive (C-suite / VP)" },
    { value: "operator", label: "Operator / GM" },
    { value: "investor", label: "Investor" },
    { value: "other", label: "Something else" },
]

const linkedin: Field = { id: "linkedin", type: "linkedin", label: "LinkedIn profile", help: "The part after linkedin.com/in/", required: true }

export const QUESTION_SETS: QuestionSet[] = [
    {
        id: "minimal",
        label: "Minimal",
        description: "Phone, then LinkedIn. What the current homepage form was built for.",
        fields: [linkedin],
    },
    {
        id: "qualifier",
        label: "Qualifier",
        description: "Role, company size and goals before LinkedIn. Mostly pick-from-a-list.",
        fields: [
            { id: "role", type: "choice", multiple: false, required: true, label: "What best describes you?", options: ROLE },
            {
                id: "companySize", type: "choice", multiple: false, required: true, label: "How big is your team?",
                options: [
                    { value: "solo", label: "Just me", hint: "1" },
                    { value: "small", label: "Small", hint: "2–20" },
                    { value: "mid", label: "Mid-size", hint: "21–200" },
                    { value: "large", label: "Large", hint: "200+" },
                ],
            },
            {
                id: "goals", type: "choice", multiple: true, max: 3, required: true, label: "What do you want BudyII to take on?", help: "Select all that apply, up to 3.",
                options: [
                    { value: "inbox", label: "Inbox & scheduling" },
                    { value: "research", label: "Research & briefs" },
                    { value: "ops", label: "Operations follow-through" },
                    { value: "sales", label: "Sales & outreach" },
                    { value: "finance", label: "Finance & reporting" },
                    { value: "engineering", label: "Engineering support" },
                ],
            },
            linkedin,
        ],
    },
    {
        id: "deep",
        label: "Deep screen",
        description: "Name, work email, company, stage, goals and a free-text answer. The interview-style intake.",
        fields: [
            { id: "fullName", type: "text", required: true, label: "Full name", placeholder: "Ada Lovelace" },
            { id: "workEmail", type: "email", required: true, label: "Work email", help: "Personal addresses (Gmail, etc.) aren’t accepted.", placeholder: "ada@company.com" },
            { id: "company", type: "text", required: true, label: "Company", placeholder: "Analytical Engines Inc." },
            { id: "role", type: "choice", multiple: false, required: true, label: "What best describes you?", options: ROLE },
            {
                id: "stage", type: "choice", multiple: false, required: true, label: "Company stage",
                options: [
                    { value: "pre-seed", label: "Pre-seed / seed" },
                    { value: "series-a-b", label: "Series A–B" },
                    { value: "growth", label: "Growth" },
                    { value: "public", label: "Public / enterprise" },
                    { value: "bootstrapped", label: "Bootstrapped" },
                ],
            },
            {
                id: "goals", type: "choice", multiple: true, max: 3, required: true, label: "Where do you want more leverage?", help: "Select all that apply, up to 3.",
                options: [
                    { value: "inbox", label: "Inbox & scheduling" },
                    { value: "research", label: "Research & briefs" },
                    { value: "ops", label: "Operations follow-through" },
                    { value: "sales", label: "Sales & outreach" },
                    { value: "finance", label: "Finance & reporting" },
                    { value: "engineering", label: "Engineering support" },
                ],
            },
            { id: "hardest", type: "longtext", required: true, label: "The hardest thing you’ve built", help: "A few sentences. We read every note.", maxLength: 600 },
            linkedin,
        ],
    },
]

export const getQuestionSet = (id: string) => QUESTION_SETS.find((s) => s.id === id)

/** "https://linkedin.com/in/ada-l/?x" or "/ada-l" → "ada-l" */
export function linkedinHandle(v: string): string {
    v = v.trim()
    const m = v.match(/linkedin\.com\/in\/([^/?#\s]+)/i)
    return (m ? m[1] : v.replace(/^\/+/, "")).replace(/[/?#\s].*$/, "")
}

export type FieldResult = { ok: true; value: AnswerValue } | { ok: false; error: string }
const bad = (error: string): FieldResult => ({ ok: false, error })

/** Validates and normalizes one answer. Used by the page (to guide) and the API (to enforce). */
export function validateField(f: Field, raw: unknown): FieldResult {
    if (f.type === "choice") {
        if (f.multiple) {
            const arr = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : []
            const uniq = [...new Set(arr)]
            if (uniq.some((v) => !f.options.some((o) => o.value === v))) return bad("Pick from the options listed.")
            if (f.required && uniq.length === 0) return bad("Choose at least one.")
            if (f.max && uniq.length > f.max) return bad(`Choose up to ${f.max}.`)
            return { ok: true, value: uniq }
        }
        const v = typeof raw === "string" ? raw : ""
        if (!v) return f.required ? bad("Please choose one.") : { ok: true, value: "" }
        if (!f.options.some((o) => o.value === v)) return bad("Pick from the options listed.")
        return { ok: true, value: v }
    }
    const v = typeof raw === "string" ? raw.trim() : ""
    if (f.type === "linkedin") {
        const h = linkedinHandle(v)
        if (!h) return f.required ? bad("Required.") : { ok: true, value: "" }
        if (!/^[\w\-%.]{3,100}$/.test(h)) return bad("Enter your LinkedIn profile name, the part after linkedin.com/in/.")
        return { ok: true, value: "https://www.linkedin.com/in/" + h }
    }
    if (!v) return f.required ? bad("Required.") : { ok: true, value: "" }
    if (v.length > (f.maxLength ?? (f.type === "longtext" ? 600 : 200))) return bad("That’s too long.")
    if (f.type === "email") {
        if (!EMAIL.test(v)) return bad("Please enter a valid email.")
        if (FREE_MAIL.test(v)) return bad("Please use your work email, not a personal one like Gmail.")
    }
    return { ok: true, value: v }
}

export type AnswersResult = { ok: true; answers: Answers } | { ok: false; errors: Record<string, string> }

/** Validates a whole submission against a set; unknown keys are dropped. */
export function validateAnswers(set: QuestionSet, input: unknown): AnswersResult {
    const src = input && typeof input === "object" ? (input as Record<string, unknown>) : {}
    const answers: Answers = {}
    const errors: Record<string, string> = {}
    for (const f of set.fields) {
        const r = validateField(f, src[f.id])
        if (r.ok) answers[f.id] = r.value
        else errors[f.id] = r.error
    }
    return Object.keys(errors).length ? { ok: false, errors } : { ok: true, answers }
}

/** Human-readable answer for notifications: option labels instead of stored values. */
export function describeAnswer(f: Field, value: AnswerValue | undefined): string {
    if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) return "—"
    if (f.type !== "choice") return String(value)
    const label = (v: string) => f.options.find((o) => o.value === v)?.label ?? v
    return Array.isArray(value) ? value.map(label).join(", ") : label(value)
}
