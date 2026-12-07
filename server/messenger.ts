/* Outbound texts to requesters (invite sent, request received). Real: Twilio Programmable Messaging
   (POST /2010-04-01/Accounts/{sid}/Messages.json, form To/From|MessagingServiceSid/Body/StatusCallback, basic auth).
   Delivery receipts come back to our StatusCallback, signed with X-Twilio-Signature = base64(HMAC-SHA1(authToken, url + sorted params)).
   Not run against a live account; the fake records everything and can simulate receipts. */
import { createHmac, timingSafeEqual } from "node:crypto"

export type Sent = { providerId: string; status: string }
export interface Messenger { provider: string; send(to: string, body: string, o?: { statusCallback?: string }): Promise<Sent> }
export class MessengerError extends Error { constructor(public status: number, public code: string, message: string) { super(message) } }

export function fakeMessenger(): Messenger & { sent: { to: string; body: string; providerId: string; at: string }[]; failNext: (status: number, code?: string) => void } {
    let n = 0, fail: { status: number; code: string } | undefined
    const sent: { to: string; body: string; providerId: string; at: string }[] = []
    return {
        provider: "fake", sent,
        failNext: (status, code = "fake_failure") => { fail = { status, code } },
        async send(to, body) {
            if (fail) { const f = fail; fail = undefined; throw new MessengerError(f.status, f.code, `fake messenger: ${f.code}`) }
            if (!/^\+\d{8,15}$/.test(to)) throw new MessengerError(400, "21211", "invalid destination number")
            const providerId = `SMfake${String(++n).padStart(6, "0")}`; sent.unshift({ to, body, providerId, at: new Date().toISOString() }); return { providerId, status: "queued" }
        },
    }
}

export function twilioMessenger(o: { accountSid: string; authToken: string; from?: string; messagingServiceSid?: string; fetchImpl?: typeof fetch }): Messenger {
    if (!o.from && !o.messagingServiceSid) throw new Error("Twilio messaging needs TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID")
    return {
        provider: "twilio",
        async send(to, body, opts = {}) {
            const form = new URLSearchParams({ To: to, Body: body, ...(o.messagingServiceSid ? { MessagingServiceSid: o.messagingServiceSid } : { From: o.from! }), ...(opts.statusCallback ? { StatusCallback: opts.statusCallback } : {}) })
            const res = await (o.fetchImpl ?? fetch)(`https://api.twilio.com/2010-04-01/Accounts/${o.accountSid}/Messages.json`, { method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${o.accountSid}:${o.authToken}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: form })
            const j = (await res.json().catch(() => ({}))) as { sid?: string; status?: string; code?: number; message?: string }
            if (!res.ok || !j.sid) throw new MessengerError(res.status, String(j.code ?? res.status), j.message ?? `Twilio ${res.status}`)
            return { providerId: j.sid, status: j.status ?? "queued" }
        },
    }
}

export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
    const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("")
    return createHmac("sha1", authToken).update(data).digest("base64")
}
export function verifyTwilioSignature(authToken: string | undefined, url: string, params: Record<string, string>, header: string | undefined): boolean {
    if (!authToken || !header) return false
    const want = Buffer.from(twilioSignature(authToken, url, params)), got = Buffer.from(header)
    return want.length === got.length && timingSafeEqual(want, got)
}
