/* The questions asked on the lander, as data. The page renders from this and the API validates against it,
   so "what we ask" is changed in one place. Each question set is one "information requested" variant. */

export type Option = { value: string; label: string; hint?: string }
/* `group`: consecutive fields sharing a group render side by side, and count as one step in "one at a time".
   `sublabel`: small text under the input. */
type Base = { id: string; label: string; help?: string; sublabel?: string; required: boolean; group?: string }
export type TextField = Base & { type: "text" | "email" | "phone" | "number" | "longtext" | "linkedin"; placeholder?: string; maxLength?: number; allowPersonal?: boolean }
/** `columns`: lay the options out in a grid of this many columns (classic list style only). */
export type ChoiceField = Base & { type: "choice"; multiple: boolean; options: Option[]; max?: number; columns?: number }
export type Field = TextField | ChoiceField
export type AnswerValue = string | string[]
export type Answers = Record<string, AnswerValue>
export type Page = { title: string; intro?: string; fields: string[] }
export type QuestionSet = {
    id: string
    label: string
    description: string
    fields: Field[]
    /** "invite": the founder/executive invite flow. "senior-living": the Budy for Senior Living discovery-call intake. */
    track: "invite" | "senior-living"
    /** false = no phone verification; the form posts to /api/lead and is keyed by email instead. Default true. */
    verifyPhone?: boolean
    /** show a red * on required fields (the benchmark form does) */
    requiredMarks?: boolean
    groupLabels?: Record<string, string>
    /** for the "pages" layout: which fields appear on which page */
    pages?: Page[]
}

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

const MET_BEFORE: Option[] = [
    { value: "event", label: "Yes, at a conference or event" },
    { value: "company", label: "No, but someone from my company has met you guys" },
    { value: "first", label: "Not yet! This would be my first time connecting" },
]
const ORG_TYPE: Option[] = [
    { value: "operator", label: "Senior Living Operator/Management Company" },
    { value: "community", label: "Individual Community or Property" },
    { value: "agency", label: "Marketing or Digital Agency Supporting Senior Living" },
    { value: "vendor", label: "Technology or Service Vendor" },
    { value: "other", label: "Other" },
]

/* Budy for Senior Living: modeled on the existing discovery-call intake (two pages: contact details, then two
   qualifying questions). Phone is optional there and not verified, so this set posts to /api/lead. */
const SENIOR_LIVING: QuestionSet = {
    id: "senior-living",
    track: "senior-living",
    label: "Budy for Senior Living",
    description: "Discovery-call intake: name, email, optional phone, organization, then two qualifying questions.",
    verifyPhone: false,
    requiredMarks: true,
    groupLabels: { name: "Name" },
    pages: [
        { title: "A little about you", fields: ["firstName", "lastName", "email", "phone", "organization"] },
        {
            title: "Thanks for your interest in Budy!",
            intro: "We’re excited to connect and learn about your organization. To make sure we bring the most value to your discovery call, please take a moment to answer a few quick questions. (This isn’t a sales call, our CEO personally joins these sessions to explore how AI teammates can help your team thrive.)",
            fields: ["metBefore", "orgType"],
        },
    ],
    fields: [
        { id: "firstName", type: "text", required: true, label: "First name", sublabel: "First Name", group: "name" },
        { id: "lastName", type: "text", required: true, label: "Last name", sublabel: "Last Name", group: "name" },
        { id: "email", type: "email", required: true, allowPersonal: true, label: "Email", sublabel: "example@example.com", group: "contact" },
        { id: "phone", type: "phone", required: false, label: "Phone Number", sublabel: "Please enter a valid phone number.", group: "contact" },
        { id: "organization", type: "text", required: true, label: "Organization" },
        { id: "metBefore", type: "choice", multiple: false, required: true, label: "Have we met or connected before?", options: MET_BEFORE },
        { id: "orgType", type: "choice", multiple: true, required: true, label: "Which best describes your organization?", options: ORG_TYPE },
    ],
}

/* E: the D form plus a third "Last questions!" page of extra data collection. Same two pages first, so it can be
   compared directly with D. The third page is written for BudyII (what they would hand an AI teammate, how big the
   team is) rather than carrying over a community-operator questionnaire. */
const SENIOR_LIVING_EXTENDED: QuestionSet = {
    ...SENIOR_LIVING,
    id: "senior-living-extended",
    label: "Budy for Senior Living (extended)",
    description: "The discovery-call intake plus a third page: what they'd hand an AI teammate, team size, and what inspired them.",
    pages: [
        ...SENIOR_LIVING.pages!,
        { title: "Last questions!", fields: ["workOn", "teamSize", "teammates", "inspiration"] },
    ],
    fields: [
        ...SENIOR_LIVING.fields,
        {
            id: "workOn", type: "choice", multiple: true, required: false, columns: 2, label: "What would you hand to a BudyII teammate first?", help: "Select all that apply.",
            options: [
                { value: "inbox", label: "Inbox & scheduling" },
                { value: "research", label: "Research & briefs" },
                { value: "ops", label: "Operations follow-through" },
                { value: "sales", label: "Sales & outreach" },
                { value: "finance", label: "Finance & reporting" },
                { value: "comms", label: "Customer & stakeholder communication" },
                { value: "other", label: "Other" },
            ],
        },
        { id: "teamSize", type: "number", required: false, label: "Team size", sublabel: "People on your team", group: "scale" },
        { id: "teammates", type: "number", required: false, label: "AI teammates", sublabel: "How many to start with", group: "scale" },
        { id: "inspiration", type: "longtext", required: false, maxLength: 600, label: "What inspired you to explore an AI Teammate?", help: "Tell us a bit about the mission you want to accomplish with them." },
    ],
}

export const QUESTION_SETS: QuestionSet[] = [
    {
        id: "minimal",
        track: "invite",
        label: "Minimal",
        description: "Phone, then LinkedIn. What the current homepage form was built for.",
        fields: [linkedin],
    },
    {
        id: "qualifier",
        track: "invite",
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
        track: "invite",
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

QUESTION_SETS.push(SENIOR_LIVING, SENIOR_LIVING_EXTENDED)

/** The sets the "Questions asked" picker offers (Senior Living has its own A–D presets). */
export const INVITE_SETS = QUESTION_SETS.filter((s) => s.track === "invite")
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
        if (!f.allowPersonal && FREE_MAIL.test(v)) return bad("Please use your work email, not a personal one like Gmail.")
    }
    if (f.type === "number") {
        if (!/^\d{1,7}$/.test(v)) return bad("Please enter a whole number.")
    }
    if (f.type === "phone") {
        const n = v.replace(/\D/g, "").length
        if (!/^\+?[\d\s().\-]+$/.test(v) || n < 10 || n > 15) return bad("Please enter a valid phone number.")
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
