import type { Answers } from "../shared/forms.ts"

export type CrmRef = { id: string; url?: string; personId?: string; /** Pipedrive user the ownership rules assigned at creation */ ownerId?: number }

export type InviteRequest = {
    id: string
    /** Dedupe key: the verified E.164 phone for invite requests, "email:<address>" for unverified leads. */
    key: string
    /** Invite requests: verified E.164. Senior Living leads: optional, as typed, unverified. */
    phone?: string
    verified: boolean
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

/** Source of truth for requests, keyed by InviteRequest.key. */
export interface Store {
    get(key: string): Promise<InviteRequest | undefined>
    put(r: InviteRequest): Promise<void>
    list(): Promise<InviteRequest[]>
    /** Remove a request (privacy erasure and retention). */
    delete?(key: string): Promise<void>
}
