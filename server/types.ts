import type { Answers } from "../shared/forms.ts"

export type CrmRef = { id: string; url?: string; personId?: string }

export type InviteRequest = {
    id: string
    phone: string // E.164, verified
    createdAt: string
    updatedAt: string
    source: { questionSet: string; layout?: string; choiceStyle?: string; verify?: string }
    answers: Answers
    name?: string
    email?: string
    crm?: CrmRef
    /** Downstream failures are recorded, never swallowed. There is no retry queue yet (see docs/ARCHITECTURE.md). */
    errors?: string[]
}

/** Texts and checks a one-time code. Real: Twilio Verify. */
export interface SmsVerifier {
    start(phone: string): Promise<void>
    check(phone: string, code: string): Promise<boolean>
}

/** Creates and updates the lead. Real: Pipedrive. */
export interface Crm {
    createLead(r: InviteRequest): Promise<CrmRef>
    updateLead(ref: CrmRef, r: InviteRequest): Promise<void>
}

/** Tells the Budy team. Real: Slack. */
export interface Notifier {
    newRequest(r: InviteRequest, crm?: CrmRef): Promise<void>
    requestUpdated(r: InviteRequest, crm: CrmRef | undefined, what: string): Promise<void>
}

/** Source of truth for requests, keyed by verified phone. */
export interface Store {
    get(phone: string): Promise<InviteRequest | undefined>
    put(r: InviteRequest): Promise<void>
    list(): Promise<InviteRequest[]>
}
