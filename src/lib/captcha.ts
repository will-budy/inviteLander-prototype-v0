/* Bot check (Cloudflare Turnstile). The server says whether it is on via /api/config; the widget produces a one-time token
   that the send-code and lead requests carry. The `fake` provider (local runs) hands out the token "ok". */
let token = ""
let widget: string | undefined
declare global { interface Window { turnstile?: { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id?: string): void } } }
export const captchaToken = () => token
/** Tokens are single use: ask for a fresh one after each request that consumed it. */
export function resetCaptcha() { token = ""; if (widget && window.turnstile) window.turnstile.reset(widget) }
export function mountCaptcha(el: HTMLElement, cfg: { provider: string; siteKey?: string }) {
    if (cfg.provider === "fake") { token = "ok"; return }
    if (cfg.provider !== "turnstile" || !cfg.siteKey) return
    const go = () => { widget = window.turnstile!.render(el, { sitekey: cfg.siteKey, callback: (t: string) => { token = t }, "expired-callback": () => { token = "" }, "error-callback": () => { token = "" } }) }
    if (window.turnstile) return go()
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = go; document.head.appendChild(s)
}
