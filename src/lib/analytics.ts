/* Anonymous form-funnel events: a random per-visit id, a step name, and (for questions) the field id. Never answers or contact details. */
const sid = (() => { try { let s = sessionStorage.getItem("funnel-sid"); if (!s) { s = crypto.randomUUID().replace(/-/g, "").slice(0, 24); sessionStorage.setItem("funnel-sid", s) } return s } catch { return "anon-" + Math.random().toString(36).slice(2, 14) } })()
const seen = new Set<string>()
export function track(set: string, step: string, detail?: string) {
    const key = step + ":" + (detail ?? ""); if (seen.has(key)) return; seen.add(key)
    const body = JSON.stringify({ sid, set, step, detail })
    try { if (!navigator.sendBeacon?.("/api/analytics", new Blob([body], { type: "application/json" }))) void fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }) } catch { /* analytics must never break the form */ }
}
