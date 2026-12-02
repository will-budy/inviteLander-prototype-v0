/* Fake providers: the whole flow runs with no credentials. Everything they "send" lands in the Outbox,
   which the page's dev console shows, so you can see exactly what Twilio, Pipedrive and Slack would receive. */
import { QUESTION_SETS, describeAnswer } from "../../shared/forms.ts"
import type { Crm, CrmRef, InviteRequest, Notifier, SmsVerifier, Store } from "../types.ts"
import { formatSlackMessage, requestTitle } from "./slack.ts"

export const FAKE_CODE = "123456"

export type OutboxEvent = { at: string; kind: "sms" | "crm" | "slack"; summary: string; detail: string }

export class Outbox {
    private events: OutboxEvent[] = []
    push(kind: OutboxEvent["kind"], summary: string, detail: string) {
        this.events.unshift({ at: new Date().toISOString(), kind, summary, detail })
        this.events.length = Math.min(this.events.length, 100)
    }
    list() { return [...this.events] }
    clear() { this.events = [] }
}

export function fakeSms(outbox: Outbox): SmsVerifier {
    return {
        async start(phone) { outbox.push("sms", `Verification text to ${phone}`, `Fake mode: any real code is ignored. Use ${FAKE_CODE}.`) },
        async check(_phone, code) { return code === FAKE_CODE },
    }
}

export function fakeCrm(outbox: Outbox): Crm {
    return {
        async createLead(r) {
            const ref: CrmRef = { id: "lead-" + r.id.slice(0, 8), url: "https://example.invalid/leads/" + r.id, personId: "person-" + r.id.slice(0, 8) }
            outbox.push("crm", `Pipedrive lead created (${ref.id})`, crmDetail(r))
            return ref
        },
        async updateLead(ref, r) { outbox.push("crm", `Pipedrive lead updated (${ref.id})`, crmDetail(r)) },
    }
}

export function fakeNotifier(outbox: Outbox): Notifier {
    return {
        async newRequest(r, crm) { outbox.push("slack", `Slack: ${requestTitle(r).toLowerCase()}`, plain(formatSlackMessage(r, crm, requestTitle(r)))) },
        async requestUpdated(r, crm, what) { outbox.push("slack", `Slack: request updated (${what})`, plain(formatSlackMessage(r, crm, requestTitle(r, what)))) },
    }
}

// Slack decodes these entities itself; show the decoded text so the dev console reads naturally.
const plain = (m: { text: string }) => m.text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")

function crmDetail(r: InviteRequest) {
    const set = QUESTION_SETS.find((s) => s.id === r.source.questionSet)
    const str = (v: unknown) => (typeof v === "string" ? v : "")
    const name = r.name || str(r.answers.fullName) || [str(r.answers.firstName), str(r.answers.lastName)].filter(Boolean).join(" ")
    const lines = [`Person: ${name || "(no name yet)"}${r.phone ? " · " + r.phone : ""}${r.email ? " · " + r.email : ""}`]
    for (const f of set?.fields ?? []) lines.push(`${f.label}: ${describeAnswer(f, r.answers[f.id])}`)
    return lines.join("\n")
}
