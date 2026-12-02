import { getQuestionSet, describeAnswer } from "../../shared/forms.ts"
import type { Crm, CrmRef, InviteRequest } from "../types.ts"

export type PipedriveConfig = { apiToken: string; companyDomain: string }

/* Pipedrive v1: Person + Lead (+ a Note holding the answers, so no custom fields need setting up first).
   Written to the documented API; NOT yet exercised against a live account. Field mapping is a go-live check. */
export function pipedriveCrm(c: PipedriveConfig, fetchImpl: typeof fetch = fetch): Crm {
    const base = `https://${c.companyDomain}.pipedrive.com/api/v1`
    async function call<T>(method: string, path: string, body: unknown): Promise<T> {
        const res = await fetchImpl(base + path, { method, headers: { "x-api-token": c.apiToken, "Content-Type": "application/json" }, body: JSON.stringify(body) })
        if (!res.ok) throw new Error(`Pipedrive ${method} ${path} ${res.status}`)
        return ((await res.json()) as { data: T }).data
    }
    const str = (v: unknown) => (typeof v === "string" ? v : "")
    const displayName = (r: InviteRequest) => {
        const a = r.answers
        return r.name || str(a.fullName) || [str(a.firstName), str(a.lastName)].filter(Boolean).join(" ") || str(a.linkedin).split("/in/")[1] || str(a.email) || r.phone || r.key
    }
    const contact = (r: InviteRequest) => {
        const email = r.email || str(r.answers.workEmail) || str(r.answers.email)
        const phone = r.phone || str(r.answers.phone)
        return {
            name: displayName(r),
            ...(phone ? { phone: [{ value: phone, primary: true, label: "mobile" }] } : {}),
            ...(email ? { email: [{ value: email, primary: true, label: "work" }] } : {}),
        }
    }
    const kind = (r: InviteRequest) => (getQuestionSet(r.source.questionSet)?.track === "senior-living" ? "Senior Living inquiry" : "Invite request")
    const note = (r: InviteRequest) => {
        const set = getQuestionSet(r.source.questionSet)
        return [`${kind(r)} (${r.source.questionSet} form)`, ...(set?.fields ?? []).map((f) => `${f.label}: ${describeAnswer(f, r.answers[f.id])}`)].join("\n")
    }
    return {
        async createLead(r): Promise<CrmRef> {
            const person = await call<{ id: number }>("POST", "/persons", contact(r))
            const lead = await call<{ id: string }>("POST", "/leads", { title: `${kind(r)} · ${displayName(r)}`, person_id: person.id })
            await call("POST", "/notes", { content: note(r), lead_id: lead.id })
            return { id: lead.id, personId: String(person.id), url: `https://${c.companyDomain}.pipedrive.com/leads/inbox/${lead.id}` }
        },
        async updateLead(ref, r) {
            if (ref.personId) await call("PUT", `/persons/${ref.personId}`, contact(r))
            await call("POST", "/notes", { content: note(r), lead_id: ref.id })
        },
    }
}
