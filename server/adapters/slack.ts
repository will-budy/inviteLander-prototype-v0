import { getQuestionSet, describeAnswer } from "../../shared/forms.ts"
import type { CrmRef, InviteRequest, Notifier } from "../types.ts"

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export type SlackMessage = { text: string; blocks: unknown[] }

/** The notification the team sees. Pure, so it is unit-tested and the fake notifier shows the same text. */
export function formatSlackMessage(r: InviteRequest, crm: CrmRef | undefined, title: string): SlackMessage {
    const set = getQuestionSet(r.source.questionSet)
    const linkedin = typeof r.answers.linkedin === "string" ? r.answers.linkedin : ""
    const lines: string[] = [`*Phone:* ${esc(r.phone)} (verified)`]
    if (linkedin) lines.push(`*LinkedIn:* <${esc(linkedin)}|${esc(linkedin.replace("https://www.", ""))}>`)
    const name = r.name ?? (typeof r.answers.fullName === "string" ? r.answers.fullName : "")
    const email = r.email ?? (typeof r.answers.workEmail === "string" ? r.answers.workEmail : "")
    if (name) lines.push(`*Name:* ${esc(name)}`)
    if (email) lines.push(`*Work email:* ${esc(email)}`)
    for (const f of set?.fields ?? []) {
        if (f.id === "linkedin" || f.id === "fullName" || f.id === "workEmail") continue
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
        newRequest: (r, crm) => send(formatSlackMessage(r, crm, "New invite request")),
        requestUpdated: (r, crm, what) => send(formatSlackMessage(r, crm, `Invite request updated — ${what}`)),
    }
}
