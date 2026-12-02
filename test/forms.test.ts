import assert from "node:assert/strict"
import { test } from "node:test"
import { getQuestionSet, linkedinHandle, validateAnswers, validateField, QUESTION_SETS, INVITE_SETS } from "../shared/forms.ts"
import { complete, digits, isAllowedPhone, COUNTRIES } from "../shared/phone.ts"

test("linkedin handle is extracted from a pasted URL and stored as a full URL", () => {
    assert.equal(linkedinHandle("https://www.linkedin.com/in/ada-l/?utm=x"), "ada-l")
    const f = getQuestionSet("minimal")!.fields[0]
    assert.deepEqual(validateField(f, "https://linkedin.com/in/ada-l"), { ok: true, value: "https://www.linkedin.com/in/ada-l" })
    assert.equal(validateField(f, "x").ok, false)
    assert.equal(validateField(f, "").ok, false)
})

test("every question set validates a complete answer and rejects an empty one", () => {
    for (const set of QUESTION_SETS) {
        const good: Record<string, unknown> = {}
        for (const f of set.fields) {
            good[f.id] = f.type === "choice" ? (f.multiple ? [f.options[0].value] : f.options[0].value)
                : f.type === "email" ? "ada@company.com" : f.type === "phone" ? "(703) 470-6037" : f.type === "number" ? "12" : f.type === "linkedin" ? "ada-lovelace" : "Some text"
        }
        assert.equal(validateAnswers(set, good).ok, true, set.id)
        const empty = validateAnswers(set, {})
        assert.equal(empty.ok, false, set.id)
        for (const p of set.pages ?? []) for (const id of p.fields) assert.ok(set.fields.some((f) => f.id === id), `${set.id} page lists unknown field ${id}`)
    }
})

test("choice answers must come from the listed options and respect max", () => {
    const set = getQuestionSet("qualifier")!
    const goals = set.fields.find((f) => f.id === "goals")!
    assert.equal(validateField(goals, ["nope"]).ok, false)
    assert.equal(validateField(goals, ["inbox", "research", "ops", "sales"]).ok, false)
    assert.deepEqual(validateField(goals, ["inbox", "inbox", "ops"]), { ok: true, value: ["inbox", "ops"] })
    const role = set.fields.find((f) => f.id === "role")!
    assert.equal(validateField(role, "wizard").ok, false)
})

test("work email rejects personal domains, unknown answer keys are dropped", () => {
    const set = getQuestionSet("deep")!
    const email = set.fields.find((f) => f.id === "workEmail")!
    assert.equal(validateField(email, "ada@gmail.com").ok, false)
    assert.equal(validateField(email, "not-an-email").ok, false)
    assert.equal(validateField(email, "ada@company.com").ok, true)
    const r = validateAnswers(getQuestionSet("minimal")!, { linkedin: "ada-lovelace", evil: "x" })
    assert.ok(r.ok && !("evil" in r.answers))
})

test("phone helpers: national prefix, completeness, allow-list", () => {
    const uk = COUNTRIES.find((c) => c[1] === "United Kingdom")!
    assert.equal(digits("07400 123456", uk), "7400123456")
    assert.equal(complete("7400123456", uk), true)
    assert.equal(isAllowedPhone("+11155550123"), false) // NANP area codes cannot start with 0 or 1
    assert.equal(isAllowedPhone("+14155550123"), true)
    assert.equal(isAllowedPhone("+447400123456"), true)
    assert.equal(isAllowedPhone("+99912345678"), false)
    assert.equal(isAllowedPhone("4155550123"), false)
})

test("senior living set: phone optional but validated, personal email allowed, org type is multi-select", () => {
    const set = getQuestionSet("senior-living")!
    assert.equal(set.track, "senior-living")
    assert.equal(set.verifyPhone, false)
    assert.ok(!INVITE_SETS.includes(set), "senior living has its own presets, not the invite picker")
    const base = { firstName: "Sam", lastName: "Lee", email: "sam@gmail.com", organization: "Acme", metBefore: "first", orgType: ["operator"] }
    assert.equal(validateAnswers(set, base).ok, true) // no phone, gmail is fine here
    assert.equal(validateAnswers(set, { ...base, phone: "(703) 470-6037" }).ok, true)
    const bad = validateAnswers(set, { ...base, phone: "12345" })
    assert.ok(!bad.ok && bad.errors.phone === "Please enter a valid phone number.")
    assert.equal(validateAnswers(set, { ...base, orgType: [] }).ok, false)
    assert.equal(validateAnswers(set, { ...base, orgType: ["operator", "vendor"] }).ok, true)
    assert.equal(validateAnswers(set, { ...base, metBefore: "maybe" }).ok, false)
    assert.deepEqual(set.pages!.map((p) => p.fields.length), [5, 2]) // matches the two-page original form
})

test("extended senior living (E): D's two pages plus a third optional page with numbers and a grid of select-all options", () => {
    const d = getQuestionSet("senior-living")!
    const e = getQuestionSet("senior-living-extended")!
    assert.equal(e.track, "senior-living")
    assert.equal(e.verifyPhone, false)
    assert.deepEqual(e.pages!.slice(0, 2), d.pages) // identical first two pages, so E compares cleanly against D
    assert.equal(e.pages![2].title, "Last questions!")
    const base = { firstName: "Sam", lastName: "Lee", email: "sam@acme.org", organization: "Acme", metBefore: "first", orgType: ["operator"] }
    assert.equal(validateAnswers(e, base).ok, true) // the third page is optional
    const full = validateAnswers(e, { ...base, workOn: ["inbox", "ops"], teamSize: "40", teammates: "3", inspiration: "Free up my team." })
    assert.ok(full.ok && full.answers.teamSize === "40")
    const bad = validateAnswers(e, { ...base, teamSize: "forty", workOn: ["nope"] })
    assert.ok(!bad.ok && bad.errors.teamSize && bad.errors.workOn)
    assert.equal(validateAnswers(e, { ...base, inspiration: "x".repeat(601) }).ok, false)
    const workOn = e.fields.find((f) => f.id === "workOn")
    assert.ok(workOn?.type === "choice" && workOn.multiple && workOn.columns === 2)
})
