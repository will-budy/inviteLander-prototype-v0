/* Bot check for the public lander endpoints. Off unless configured. Cloudflare Turnstile verifies a token the widget
   produced (docs: developers.cloudflare.com/turnstile/get-started/server-side-validation); `fake` is for local runs/tests only. */
export interface Captcha { provider: string; siteKey?: string; verify(token: string | undefined, ip?: string): Promise<boolean> }

export function turnstile(secret: string, siteKey: string, f: typeof fetch = fetch): Captcha {
    return {
        provider: "turnstile", siteKey,
        async verify(token, ip) {
            if (!token || token.length > 2048) return false
            const body = new URLSearchParams({ secret, response: token, ...(ip && ip !== "local" ? { remoteip: ip } : {}) })
            try { const r = await f("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body }); return ((await r.json()) as { success?: boolean }).success === true } catch { return false }   // fail closed
        },
    }
}
export const fakeCaptcha = (): Captcha => ({ provider: "fake", siteKey: "fake-site-key", verify: async (token) => token === "ok" })

export function captchaFromEnv(env: Record<string, string | undefined>, f?: typeof fetch): Captcha | undefined {
    const p = env.CAPTCHA_PROVIDER; if (!p || p === "off") return undefined
    if (p === "fake") { if (env.NODE_ENV === "production") throw new Error("CAPTCHA_PROVIDER=fake is not allowed in production"); return fakeCaptcha() }
    if (p === "turnstile") { if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY) throw new Error("CAPTCHA_PROVIDER=turnstile needs TURNSTILE_SECRET and TURNSTILE_SITE_KEY"); return turnstile(env.TURNSTILE_SECRET, env.TURNSTILE_SITE_KEY, f) }
    throw new Error(`CAPTCHA_PROVIDER must be off, turnstile or fake, got "${p}"`)
}
