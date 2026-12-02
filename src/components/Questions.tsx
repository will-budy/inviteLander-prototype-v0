import { useContext, useMemo, useState } from "react"
import { validateField, type Answers, type Field, type QuestionSet } from "../../shared/forms.ts"
import type { ChoiceStyle, Layout } from "../lib/settings.ts"
import { FormStyle, Question } from "./fields.tsx"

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

/* A block is one question, or a run of fields that share a `group` (First/Last name, Email/Phone) shown side by side. */
type Block = { key: string; label?: string; fields: Field[] }
type Unit = { title?: string; intro?: string; blocks: Block[] }

function toBlocks(fields: Field[], groupLabels: QuestionSet["groupLabels"]): Block[] {
    const out: Block[] = []
    for (const f of fields) {
        const last = out[out.length - 1]
        if (f.group && last?.key === f.group) last.fields.push(f)
        else out.push({ key: f.group ?? f.id, label: f.group ? groupLabels?.[f.group] : undefined, fields: [f] })
    }
    return out
}

/* "One at a time": a block per screen. "One page": every block together. "Pages": the set's own pages, each with
   a title and intro, walked with Back/Next (the original discovery-call form). Validation is the shared function
   the API enforces. */
function toUnits(set: QuestionSet, layout: Layout): Unit[] {
    const blocks = toBlocks(set.fields, set.groupLabels)
    if (layout === "stepped") return blocks.map((b) => ({ blocks: [b] }))
    if (layout === "pages" && set.pages) {
        return set.pages.map((p) => ({
            title: p.title,
            intro: p.intro,
            blocks: toBlocks(p.fields.map((id) => set.fields.find((f) => f.id === id)!).filter(Boolean), set.groupLabels),
        }))
    }
    return [{ blocks }]
}

export function Questions({ set, layout, choiceStyle, initial, submitLabel, busy, serverErrors, onDone }: Props) {
    const { marks } = useContext(FormStyle)
    const [answers, setAnswers] = useState<Answers>(initial)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [i, setI] = useState(0)
    const units = useMemo(() => toUnits(set, layout), [set, layout])
    const set1 = (id: string, v: Answers[string]) => { setAnswers((a) => ({ ...a, [id]: v })); setErrors((e) => (e[id] ? { ...e, [id]: "" } : e)) }
    const shown = { ...serverErrors, ...Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) }

    function check(list: Field[]) {
        const next: Record<string, string> = {}
        for (const f of list) { const r = validateField(f, answers[f.id]); if (!r.ok) next[f.id] = r.error }
        setErrors((e) => ({ ...e, ...next }))
        return Object.keys(next).length === 0
    }

    const u = units[i]
    const last = i === units.length - 1
    const unitFields = u.blocks.flatMap((b) => b.fields)
    const multi = units.length > 1

    function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!check(unitFields)) return
        if (!last) return setI(i + 1)
        if (check(set.fields)) onDone(answers)
    }

    return (
        <form className={`qs${marks ? " marks" : ""}`} noValidate onSubmit={submit}>
            {multi && (
                <div className="progress" aria-label={`Step ${i + 1} of ${units.length}`}>
                    <div className="bar"><i style={{ width: `${((i + 1) / units.length) * 100}%` }} /></div>
                    <span>{i + 1} / {units.length}</span>
                </div>
            )}
            {u.title && <h2 className="page-title">{u.title}</h2>}
            {u.intro && <p className="page-intro">{u.intro}</p>}
            {u.blocks.map((b) => {
                const qs = b.fields.map((f) => (
                    <Question key={f.id} field={f} value={answers[f.id]} onChange={(v) => set1(f.id, v)} error={shown[f.id]}
                        choiceStyle={choiceStyle} hideLabel={!!b.label} autoFocus={layout === "stepped" && i > 0} />
                ))
                if (b.fields.length === 1) return qs[0]
                return (
                    <div className="q-group" key={b.key} role="group" aria-label={b.label}>
                        {b.label && <span className="q-label">{b.label}{marks && b.fields.some((f) => f.required) && <i className="req" aria-hidden="true"> *</i>}</span>}
                        <div className="q-row">{qs}</div>
                    </div>
                )
            })}
            <div className="row">
                {i > 0 && <button className="btn ghost" type="button" onClick={() => setI(i - 1)}>Back</button>}
                <button className={`btn${busy ? " is-busy" : ""}`} type="submit" disabled={busy}>{last ? submitLabel : "Next"}</button>
            </div>
        </form>
    )
}
