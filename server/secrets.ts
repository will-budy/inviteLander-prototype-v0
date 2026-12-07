/* Secrets at rest: AES-256-GCM with a key from SECRETS_KEY (base64, 32 bytes), else (non-production only) derived from SESSION_SECRET, else a
   random key kept in a separate 0600 file (dev only). Sealed values look like "enc:v1:<iv>.<tag>.<ciphertext>". */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"

export function loadKey(env: Record<string, string | undefined>, devKeyFile = ".data/secret.key"): Buffer {
    if (env.SECRETS_KEY) { const k = Buffer.from(env.SECRETS_KEY, "base64"); if (k.length !== 32) throw new Error("SECRETS_KEY must be 32 bytes, base64-encoded (e.g. `openssl rand -base64 32`)"); return k }
    if (env.NODE_ENV === "production") throw new Error("SECRETS_KEY is required when NODE_ENV=production (32 bytes, base64: `openssl rand -base64 32`). It is separate from SESSION_SECRET so rotating sessions never makes stored tokens unreadable")
    if (env.SESSION_SECRET) return scryptSync(env.SESSION_SECRET, "invite-tower-secrets-v1", 32)
    if (env.NODE_ENV === "production") throw new Error("SECRETS_KEY (or SESSION_SECRET) is required when NODE_ENV=production")
    if (existsSync(devKeyFile)) return Buffer.from(readFileSync(devKeyFile, "utf8").trim(), "base64")
    const k = randomBytes(32); mkdirSync(dirname(devKeyFile), { recursive: true }); writeFileSync(devKeyFile, k.toString("base64"), { mode: 0o600 }); return k
}
export const isSealed = (s: unknown): s is string => typeof s === "string" && s.startsWith("enc:v1:")
export function seal(plain: string, key: Buffer): string {
    const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv), ct = Buffer.concat([c.update(plain, "utf8"), c.final()])
    return `enc:v1:${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${ct.toString("base64")}`
}
/** Plaintext (legacy) values pass through unchanged so old files keep working. A wrong key throws. */
export function open(s: string, key: Buffer): string {
    if (!isSealed(s)) return s
    const [iv, tag, ct] = s.slice(7).split(".").map((x) => Buffer.from(x, "base64"))
    const d = createDecipheriv("aes-256-gcm", key, iv!); d.setAuthTag(tag!)
    return Buffer.concat([d.update(ct!), d.final()]).toString("utf8")
}
