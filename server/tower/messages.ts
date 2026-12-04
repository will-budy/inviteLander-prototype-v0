/* Slack message templates for invite requests: Block Kit (header/section/context/actions blocks, button elements)
   with a plain-text fallback. Limits follow the docs: header text 150 chars, section fields max 10, 50 blocks. */
import { QUESTION_SETS, describeAnswer, getQuestionSet } from "../../shared/forms.ts"
import type { InviteRequest } from "../types.ts"
import type { RequestRow } from "./pipedrive.ts"

export type ButtonKey = "open" | "claim" | "archive"
export type Template = { id: string; name: string; header: string; showContact: boolean; showOwner: boolean; fieldIds: string[]; buttons: ButtonKey[]; footer: boolean }
export const defaultTemplates = (): Template[] => [
    { id: "invite-default", name: "Invite request", header: "New invite request", showContact: true, showOwner: true, fieldIds: ["role", "companySize", "goals", "linkedin"], buttons: ["open", "claim", "archive"], footer: true },
    { id: "senior-default", name: "Senior Living inquiry", header: "New Senior Living inquiry", showContact: true, showOwner: true, fieldIds: ["organization", "metBefore", "orgType", "inspiration"], buttons: ["open", "claim", "archive"], footer: true },
    { id: "compact", name: "Compact (one line + link)", header: "New request", showContact: true, showOwner: false, fieldIds: [], buttons: ["open"], footer: false },
]

export type NotifyData = {
    leadId?: string; ownerId?: number; title: string; track: string; verified: boolean; url?: string; formName: string; ownerName?: string
    person: { name: string; email: string; phone: string }; answers: Record<string, string>
}
const clean = (v: unknown) => (typeof v === "string" ? v : "")
export function fromInvite(r: InviteRequest, crm?: { id: string; url?: string }, ownerName?: string): NotifyData {
    const set = getQuestionSet(r.source.questionSet)
    const a = r.answers as Record<string, unknown>
    const answers: Record<string, string> = {}
    for (const f of set?.fields ?? []) { const v = describeAnswer(f, a[f.id] as never); if (v && v !== "—") answers[f.id] = v }
    const name = r.name || clean(a.fullName) || [clean(a.firstName), clean(a.lastName)].filter(Boolean).join(" ") || clean(a.linkedin).split("/in/")[1] || ""
    return {
        leadId: crm?.id, url: crm?.url, track: set?.track ?? "invite", verified: r.verified, formName: r.source.questionSet, ownerName,
        title: `${set?.track === "senior-living" ? "Senior Living inquiry" : "Invite request"} · ${name || r.key}`,
        person: { name, email: r.email || clean(a.workEmail) || clean(a.email), phone: r.phone || clean(a.phone) }, answers,
    }
}
export function fromRow(row: RequestRow): NotifyData {
    return { leadId: row.id, url: row.url, title: row.title, track: row.track, verified: !row.unverified, formName: row.track, ownerName: row.ownerName, person: row.person, answers: row.answers }
}
export const sampleData = (track: "invite" | "senior-living"): NotifyData => track === "invite"
    ? { leadId: "sample", title: "Invite request · Ada Lovelace", track, verified: true, url: "https://example.pipedrive.com/leads/inbox/sample", formName: "qualifier", ownerName: "Will Olson", person: { name: "Ada Lovelace", email: "ada@analytical.co", phone: "+14155550123" }, answers: { role: "Founder / CEO", companySize: "Small (11–50)", goals: "Inbox & scheduling, Operations follow-through", linkedin: "https://www.linkedin.com/in/ada" } }
    : { leadId: "sample", title: "Senior Living inquiry · Sam Lee", track, verified: false, url: "https://example.pipedrive.com/leads/inbox/sample", formName: "senior-living", person: { name: "Sam Lee", email: "sam@acme.org", phone: "" }, answers: { organization: "Acme Senior Living", metBefore: "Yes, at a conference or event", orgType: "Senior Living Operator/Management Company" } }

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const labelOf = (id: string) => { for (const s of QUESTION_SETS) { const f = s.fields.find((x) => x.id === id); if (f) return f.label } return id }
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s)

export function buildMessage(t: Template, d: NotifyData, o: { mention?: string } = {}): { text: string; blocks: unknown[] } {
    const text = `${o.mention ? o.mention + " " : ""}${t.header}: ${d.person.name || d.title}${d.person.email ? ` ${d.person.email}` : ""}`.replace(/[<>]/g, (c, i, all) => (/<[@!]/.test(all.slice(i, i + 2)) || (c === ">" && /<[@!][^<>]*$/.test(all.slice(0, i))) ? c : ""))
    const blocks: any[] = [{ type: "header", text: { type: "plain_text", text: clip(t.header, 150) } }]
    if (o.mention) blocks.push({ type: "section", text: { type: "mrkdwn", text: o.mention } })
    const top: string[] = []
    if (t.showContact) {
        top.push(`*Name*\n${esc(d.person.name || "—")}`, `*Email*\n${esc(d.person.email || "—")}`)
        top.push(`*Phone*\n${esc(d.person.phone || "—")}${d.person.phone && !d.verified ? " (unverified)" : ""}`)
    }
    if (t.showOwner) top.push(`*Owner*\n${esc(d.ownerName || "Unassigned")}`)
    if (top.length) blocks.push({ type: "section", fields: top.slice(0, 10).map((x) => ({ type: "mrkdwn", text: clip(x, 2000) })) })
    const ans = t.fieldIds.filter((id) => d.answers[id]).map((id) => ({ type: "mrkdwn", text: clip(`*${esc(labelOf(id))}*\n${esc(d.answers[id])}`, 2000) }))
    if (ans.length) blocks.push({ type: "section", fields: ans.slice(0, 10) })
    if (t.footer) blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: `${d.track === "senior-living" ? "Senior Living" : "Invite"} · ${d.verified ? "phone verified" : "not verified"} · form \`${esc(d.formName)}\`` }] })
    const els: any[] = []
    if (t.buttons.includes("open") && d.url) els.push({ type: "button", text: { type: "plain_text", text: "Open in Pipedrive" }, url: d.url, action_id: "tower_open" })
    if (d.leadId && d.leadId !== "sample") {
        const value = JSON.stringify({ lead: d.leadId })
        if (t.buttons.includes("claim")) els.push({ type: "button", text: { type: "plain_text", text: "Claim" }, style: "primary", action_id: "tower_claim", value })
        if (t.buttons.includes("archive")) els.push({ type: "button", text: { type: "plain_text", text: "Archive" }, action_id: "tower_archive", value, confirm: { title: { type: "plain_text", text: "Archive this lead?" }, text: { type: "mrkdwn", text: "It moves out of the Leads Inbox in Pipedrive." }, confirm: { type: "plain_text", text: "Archive" }, deny: { type: "plain_text", text: "Cancel" } } })
    }
    if (els.length) blocks.push({ type: "actions", elements: els.slice(0, 25) })
    return { text, blocks: blocks.slice(0, 50) }
}
/** Replace the buttons with a status line once someone acted on the message. */
export const withOutcome = (blocks: any[], status: string) => [...blocks.filter((b) => b.type !== "actions"), { type: "context", elements: [{ type: "mrkdwn", text: status }] }]
