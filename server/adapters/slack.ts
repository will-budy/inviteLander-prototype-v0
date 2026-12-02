import { getQuestionSet, describeAnswer } from "../../shared/forms.ts"
import type { CrmRef, InviteRequest, Notifier } from "../types.ts"

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export type SlackMessage = { text: string; blocks: unknown[] }

/** Headline for a request, by which form it came from. */
export function requestTitle(r: InviteRequest, update?: string): string {
    const senior = getQuestionSet(r.source.questionSet)?.track === "senior-living"
    if (update) return `${senior ? "Senior Living inquiry" : "Invite request"} updated — ${update}`
    return senior ? "New Senior Living inquiry" : "New invite request"
}

const str = (v: unknown) => (typeof v === "string" ? v : "")
// Fields shown in the header lines (or merged into them), so they are not repeated in the answer list.
const HEADER_FIELDS = new Set(["linkedin", "fullName", "firstName", "lastName", "workEmail", "email", "phone"])

/** The notification the team sees. Pure, so it is unit-tested and the fake notifier shows the same text. */
export function formatSlackMessage(r: InviteRequest, crm: CrmRef | undefined, title: string): SlackMessage {
    const set = getQuestionSet(r.source.questionSet)
    const a = r.answers
    const linkedin = str(a.linkedin)
    const name = r.name ?? (str(a.fullName) || [str(a.firstName), str(a.lastName)].filter(Boolean).join(" "))
    const email = r.email ?? (str(a.workEmail) || str(a.email))
    const phone = r.phone ?? str(a.phone)
    const lines: string[] = []
    if (name) lines.push(`*Name:* ${esc(name)}`)
    if (email) lines.push(`*Email:* ${esc(email)}`)
    if (phone) lines.push(`*Phone:* ${esc(phone)} (${r.verified ? "verified" : "unverified"})`)
    if (linkedin) lines.push(`*LinkedIn:* <${esc(linkedin)}|${esc(linkedin.replace("https://www.", ""))}>`)
    for (const f of set?.fields ?? []) {
        if (HEADER_FIELDS.has(f.id)) continue
        lines.push(`*${esc(f.label)}:* ${esc(describeAnswer(f, r.answers[f.id]))}`)
    }
    const body = lines.join("\n")
    const ctx = [`Form: ${r.source.questionSet}`, `Received ${r.createdAt}`, crm?.url ? `<${crm.url}|Open in Pipedrive>` : "Pipedrive: not linked"].join("  ·  ")
    return {
        text: `${title}\n${body.replace(/<([^|>]+)\|([^>]+)>/g, "$2 ($1)")}`,
        blocks: [
            { type: "header", text: { type: "plain_text", text: title } },
            { type: "section", text: { type: "mrkdwn", text: body } },
            { type: "context", elements: [{ type: "mrkdwn", text: ctx }] },
        ],
    }
}

/** Incoming-webhook Slack. Webhooks cannot edit or thread, so an update is a second message. */
export function slackWebhook(url: string, fetchImpl: typeof fetch = fetch): Notifier {
    const send = async (m: SlackMessage) => {
        const res = await fetchImpl(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(m) })
        if (!res.ok) throw new Error(`Slack webhook ${res.status}`)
    }
    return {
        newRequest: (r, crm) => send(formatSlackMessage(r, crm, requestTitle(r))),
        requestUpdated: (r, crm, what) => send(formatSlackMessage(r, crm, requestTitle(r, what))),
    }
}
