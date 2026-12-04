import { getQuestionSet, describeAnswer } from "../../shared/forms.ts"
import type { Crm, CrmRef, InviteRequest } from "../types.ts"
import { leadExtras, type Mapping } from "../tower/pipedrive.ts"

export type PipedriveConfig = { apiToken: string; companyDomain: string }

/* Person (API v2) + Lead (v1: Leads have no v2 create/update) + a Note (v1) holding the answers, so no custom fields
   need setting up first. Checked against Pipedrive's published reference by test/pipedrive-contract.test.ts
   (see docs/pipedrive/); NOT yet exercised against a live account. Field mapping is a go-live check. */
export function pipedriveCrm(c: PipedriveConfig, fetchImpl: typeof fetch = fetch, mapping: () => Mapping | undefined = () => undefined): Crm {
    const base = `https://${c.companyDomain}.pipedrive.com`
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
            ...(phone ? { phones: [{ value: phone, primary: true, label: "mobile" }] } : {}),
            ...(email ? { emails: [{ value: email, primary: true, label: "work" }] } : {}),
        }
    }
    const kind = (r: InviteRequest) => (getQuestionSet(r.source.questionSet)?.track === "senior-living" ? "Senior Living inquiry" : "Invite request")
    const note = (r: InviteRequest) => {
        const set = getQuestionSet(r.source.questionSet)
        return [`${kind(r)} (${r.source.questionSet} form)`, ...(set?.fields ?? []).map((f) => `${f.label}: ${describeAnswer(f, r.answers[f.id])}`)].join("\n")
    }
    return {
        async createLead(r): Promise<CrmRef> {
            const person = await call<{ id: number }>("POST", "/api/v2/persons", contact(r))
            const lead = await call<{ id: string }>("POST", "/api/v1/leads", {
                title: `${kind(r)} · ${displayName(r)}`, person_id: person.id,
                // With a control-tower mapping: label, owner and answers as custom fields (Option A). Without: just title + person.
                ...leadExtras(mapping(), getQuestionSet(r.source.questionSet)?.track ?? "invite", r.verified, r.answers, r.source.questionSet),
            })
            await call("POST", "/api/v1/notes", { content: note(r), lead_id: lead.id })
            return { id: lead.id, personId: String(person.id), url: `https://${c.companyDomain}.pipedrive.com/leads/inbox/${lead.id}` }
        },
        async updateLead(ref, r) {
            if (ref.personId) await call("PATCH", `/api/v2/persons/${ref.personId}`, contact(r))
            await call("POST", "/api/v1/notes", { content: note(r), lead_id: ref.id })
        },
    }
}
