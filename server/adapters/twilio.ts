import type { SmsVerifier } from "../types.ts"

export type TwilioConfig = { accountSid: string; authToken: string; serviceSid: string }

/* Twilio Verify v2. Written to the documented API; NOT yet exercised against a live account. */
export function twilioVerifier(c: TwilioConfig, fetchImpl: typeof fetch = fetch): SmsVerifier {
    const base = `https://verify.twilio.com/v2/Services/${encodeURIComponent(c.serviceSid)}`
    const auth = "Basic " + btoa(`${c.accountSid}:${c.authToken}`)
    const post = (path: string, form: Record<string, string>) =>
        fetchImpl(base + path, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) })
    return {
        async start(phone) {
            const res = await post("/Verifications", { To: phone, Channel: "sms" })
            if (!res.ok) throw new Error(`Twilio Verifications ${res.status}`)
        },
        async check(phone, code) {
            const res = await post("/VerificationCheck", { To: phone, Code: code })
            if (res.status === 404) return false // expired, already approved, or never started
            if (!res.ok) throw new Error(`Twilio VerificationCheck ${res.status}`)
            const body = (await res.json()) as { status?: string }
            return body.status === "approved"
        },
    }
}
