import { createContext, useContext, useId, useState } from "react"
import { linkedinHandle, type AnswerValue, type ChoiceField, type Field, type TextField } from "../../shared/forms.ts"
import type { ChoiceStyle } from "../lib/settings.ts"

/** Per-form look: `marks` shows a red * on required fields (the Senior Living benchmark does). */
export const FormStyle = createContext<{ marks: boolean }>({ marks: false })

type Props<F extends Field> = { field: F; value: AnswerValue | undefined; onChange: (v: AnswerValue) => void; error?: string; autoFocus?: boolean; hideLabel?: boolean }

function Wrap({ field, error, id, children, legend, hideLabel }: { field: Field; error?: string; id: string; children: React.ReactNode; legend?: boolean; hideLabel?: boolean }) {
    const { marks } = useContext(FormStyle)
    const head = <>
        <span className="q-label">{field.label}{marks ? field.required && <i className="req" aria-hidden="true"> *</i> : !field.required && <em> (optional)</em>}</span>
        {field.help && <span className="q-help" id={id + "-h"}>{field.help}</span>}
    </>
    return (
        <div className={`q${error ? " has-err" : ""}`} data-qid={field.id}>
            {legend ? <fieldset className="q-set"><legend>{head}</legend>{children}</fieldset>
                : hideLabel ? <label htmlFor={id} className="sr-only">{field.label}</label> : <label htmlFor={id} className="q-head">{head}</label>}
            {!legend && children}
            {field.sublabel && !error && <span className="q-sub">{field.sublabel}</span>}
            <p className="q-err" role="alert" hidden={!error}>{error}</p>
        </div>
    )
}

export function TextQuestion({ field, value, onChange, error, autoFocus, hideLabel }: Props<TextField>) {
    const id = useId()
    const v = typeof value === "string" ? value : ""
    const common = { id, value: v, autoFocus, "aria-describedby": field.help ? id + "-h" : undefined, "aria-invalid": !!error }
    return (
        <Wrap field={field} error={error} id={id} hideLabel={hideLabel}>
            {field.type === "longtext" ? <>
                <textarea {...common} rows={4} maxLength={field.maxLength ?? 600} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
                <span className="q-count">{v.length}/{field.maxLength ?? 600}</span>
            </> : field.type === "linkedin" ? (
                <div className="q-prefixed">
                    <span aria-hidden="true">linkedin.com/in/</span>
                    <input {...common} type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="your-name"
                        onChange={(e) => onChange(e.target.value)} onBlur={(e) => { const h = linkedinHandle(e.target.value); if (h !== e.target.value) onChange(h) }} />
                </div>
            ) : (
                <input {...common} type={field.type === "email" ? "email" : field.type === "phone" ? "tel" : "text"} inputMode={field.type === "number" ? "numeric" : undefined} autoComplete={field.type === "email" ? "email" : field.type === "phone" ? "tel" : "off"} placeholder={field.placeholder}
                    onChange={(e) => onChange(field.type === "number" ? e.target.value.replace(/\D/g, "").slice(0, 7) : e.target.value)} />
            )}
        </Wrap>
    )
}

/* One control family per style. Single-choice: dropdown = <select>, cards/chips = radios.
   Multi-choice: dropdown = a checklist menu, cards/chips = checkboxes. */
export function ChoiceQuestion({ field, value, onChange, error, style }: Props<ChoiceField> & { style: ChoiceStyle }) {
    const id = useId()
    const name = useId()
    const [open, setOpen] = useState(false)
    const selected: string[] = Array.isArray(value) ? value : value ? [value] : []
    const atMax = !!field.max && selected.length >= field.max
    const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : atMax ? selected : [...selected, v])

    if (style === "dropdown" && !field.multiple) {
        return (
            <Wrap field={field} error={error} id={id}>
                <select id={id} value={selected[0] ?? ""} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)}>
                    <option value="" disabled>Select one…</option>
                    {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}{o.hint ? ` (${o.hint})` : ""}</option>)}
                </select>
            </Wrap>
        )
    }
    if (style === "dropdown") {
        return (
            <Wrap field={field} error={error} id={id}>
                <div className="menu">
                    <button id={id} type="button" className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)} aria-invalid={!!error}>
                        {selected.length ? field.options.filter((o) => selected.includes(o.value)).map((o) => o.label).join(", ") : "Select all that apply…"}
                        <span aria-hidden="true">▾</span>
                    </button>
                    {open && (
                        <div className="menu-list" role="group" aria-label={field.label}>
                            {field.options.map((o) => {
                                const on = selected.includes(o.value)
                                return (
                                    <label key={o.value} className={!on && atMax ? "dim" : ""}>
                                        <input type="checkbox" checked={on} disabled={!on && atMax} onChange={() => toggle(o.value)} /> {o.label}
                                    </label>
                                )
                            })}
                        </div>
                    )}
                </div>
            </Wrap>
        )
    }
    return (
        <Wrap field={field} error={error} id={id} legend>
            <div className={`opts opts-${style}`} style={field.columns && style === "list" ? ({ "--cols": field.columns } as React.CSSProperties) : undefined}>
                {field.options.map((o) => {
                    const on = selected.includes(o.value)
                    const blocked = field.multiple && !on && atMax
                    return (
                        <label key={o.value} className={`opt${on ? " on" : ""}${blocked ? " dim" : ""}`}>
                            <input type={field.multiple ? "checkbox" : "radio"} name={name} checked={on} disabled={blocked}
                                onChange={() => (field.multiple ? toggle(o.value) : onChange(o.value))} />
                            <span className="opt-label">{o.label}</span>
                            {o.hint && <span className="opt-hint">{o.hint}</span>}
                        </label>
                    )
                })}
            </div>
        </Wrap>
    )
}

export function Question(p: Props<Field> & { choiceStyle: ChoiceStyle }) {
    return p.field.type === "choice"
        ? <ChoiceQuestion {...(p as Props<ChoiceField>)} style={p.choiceStyle} />
        : <TextQuestion {...(p as Props<TextField>)} />
}
