/* Short-lived "this phone passed verification" token (HMAC-SHA256, Web Crypto so it also runs on Workers).
   Twilio Verify approves a code once, so later steps carry this token instead of re-sending the code. */
const enc = new TextEncoder()

const toB64 = (buf: ArrayBuffer | Uint8Array) => {
    let s = ""
    for (const b of new Uint8Array(buf)) s += String.fromCharCode(b)
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
const fromB64 = (s: string) => {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"))
    return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
const hmacKey = (secret: string) => crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"])

export type TokenPayload = { phone: string; exp: number }

export async function signToken(secret: string, payload: TokenPayload): Promise<string> {
    const body = toB64(enc.encode(JSON.stringify(payload)))
    const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body))
    return `${body}.${toB64(sig)}`
}

export async function verifyToken(secret: string, token: unknown, nowMs: number): Promise<TokenPayload | null> {
    if (typeof token !== "string") return null
    const [body, sig] = token.split(".")
    if (!body || !sig) return null
    try {
        const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64(sig), enc.encode(body))
        if (!ok) return null
        const p = JSON.parse(new TextDecoder().decode(fromB64(body))) as TokenPayload
        return typeof p.phone === "string" && typeof p.exp === "number" && p.exp > nowMs ? p : null
    } catch {
        return null
    }
}
