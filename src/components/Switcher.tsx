import { useState } from "react"
import { INVITE_SETS } from "../../shared/forms.ts"
import { CHOICE_STYLES, LAYOUTS, SENIOR_VARIANTS, VERIFY_TIMINGS, type Settings } from "../lib/settings.ts"

type Opt<T extends string> = { value: T; label: string; hint: string }

function Group<T extends string>({ title, value, options, onPick }: { title: string; value: T; options: Opt<T>[]; onPick: (v: T) => void }) {
    return (
        <fieldset className="sw-group">
            <legend>{title}</legend>
            <div className="sw-opts">
                {options.map((o) => (
                    <button key={o.value} type="button" className={o.value === value ? "on" : ""} aria-pressed={o.value === value} onClick={() => onPick(o.value)}>{o.label}</button>
                ))}
            </div>
            <small>{options.find((o) => o.value === value)?.hint}</small>
        </fieldset>
    )
}

/* The prototype's control surface. Settings are mirrored into the URL, so a combination is a shareable link.
   "Budy for Senior Living" is a mode: while it is on, the four invite-form rows are greyed out and locked,
   and the A–D presets below it drive the form instead. */
export function Switcher({ settings, onChange, onRestart }: { settings: Settings; onChange: (s: Settings) => void; onRestart: () => void }) {
    const [open, setOpen] = useState(true)
    const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
    const senior = settings.senior
    return (
        <aside className={`switcher${open ? "" : " shut"}`} aria-label="Prototype controls">
            <button className="sw-toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide controls ✕" : "Form versions ⚙"}</button>
            {open && <>
                <button className={`sw-senior${senior ? " on" : ""}`} type="button" aria-pressed={senior} onClick={() => set({ senior: !senior })}>
                    <span>Budy for Senior Living</span><i aria-hidden="true">{senior ? "On" : "Off"}</i>
                </button>
                <div className={`sw-lock${senior ? "" : " locked"}`} inert={!senior} aria-disabled={!senior}>
                    <Group title="Senior Living version" value={settings.variant} options={SENIOR_VARIANTS} onPick={(variant) => set({ variant })} />
                </div>
                <div className={`sw-lock${senior ? " locked" : ""}`} inert={senior} aria-disabled={senior}>
                    <div className="sw-rows">
                        <Group title="Questions asked" value={settings.questionSet} options={INVITE_SETS.map((s) => ({ value: s.id, label: s.label, hint: s.description }))} onPick={(questionSet) => set({ questionSet })} />
                        <Group title="Layout" value={settings.layout} options={LAYOUTS} onPick={(layout) => set({ layout })} />
                        <Group title="Choice questions" value={settings.choiceStyle} options={CHOICE_STYLES} onPick={(choiceStyle) => set({ choiceStyle })} />
                        <Group title="Phone verification" value={settings.verify === "none" ? "first" : settings.verify} options={VERIFY_TIMINGS} onPick={(verify) => set({ verify })} />
                    </div>
                </div>
                <button className="sw-restart" type="button" onClick={onRestart}>↺ Restart form</button>
            </>}
        </aside>
    )
}
