import { useState } from "react"
import { validateField, type Answers, type QuestionSet } from "../../shared/forms.ts"
import type { ChoiceStyle, Layout } from "../lib/settings.ts"
import { Question } from "./fields.tsx"

type Props = {
    set: QuestionSet
    layout: Layout
    choiceStyle: ChoiceStyle
    initial: Answers
    submitLabel: string
    busy: boolean
    serverErrors?: Record<string, string>
    onDone: (a: Answers) => void
}

/* "One page" renders every question together; "One at a time" walks them with Back/Next and a progress bar.
   Validation is the same shared function the API enforces. */
export function Questions({ set, layout, choiceStyle, initial, submitLabel, busy, serverErrors, onDone }: Props) {
    const [answers, setAnswers] = useState<Answers>(initial)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [i, setI] = useState(0)
    const fields = set.fields
    const set1 = (id: string, v: Answers[string]) => { setAnswers((a) => ({ ...a, [id]: v })); setErrors((e) => (e[id] ? { ...e, [id]: "" } : e)) }
    const shown = { ...serverErrors, ...Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) }

    function check(list: typeof fields) {
        const next: Record<string, string> = {}
        for (const f of list) { const r = validateField(f, answers[f.id]); if (!r.ok) next[f.id] = r.error }
        setErrors((e) => ({ ...e, ...next }))
        return Object.keys(next).length === 0
    }
    const finish = () => { if (check(fields)) onDone(answers) }

    if (layout === "single") {
        return (
            <form className="qs" noValidate onSubmit={(e) => { e.preventDefault(); finish() }}>
                {fields.map((f) => <Question key={f.id} field={f} value={answers[f.id]} onChange={(v) => set1(f.id, v)} error={shown[f.id]} choiceStyle={choiceStyle} />)}
                <button className={`btn${busy ? " is-busy" : ""}`} type="submit" disabled={busy}>{submitLabel}</button>
            </form>
        )
    }
    const f = fields[i]
    const last = i === fields.length - 1
    return (
        <form className="qs" noValidate onSubmit={(e) => { e.preventDefault(); if (!check([f])) return; if (last) finish(); else setI(i + 1) }}>
            <div className="progress" aria-label={`Question ${i + 1} of ${fields.length}`}>
                <div className="bar"><i style={{ width: `${((i + 1) / fields.length) * 100}%` }} /></div>
                <span>{i + 1} / {fields.length}</span>
            </div>
            <Question key={f.id} field={f} value={answers[f.id]} onChange={(v) => set1(f.id, v)} error={shown[f.id]} choiceStyle={choiceStyle} autoFocus={i > 0} />
            <div className="row">
                {i > 0 && <button className="btn ghost" type="button" onClick={() => setI(i - 1)}>Back</button>}
                <button className={`btn${busy ? " is-busy" : ""}`} type="submit" disabled={busy}>{last ? submitLabel : "Next"}</button>
            </div>
        </form>
    )
}
