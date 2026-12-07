// Same-origin by default (Vite proxies /api in dev). Set VITE_API_BASE when the API lives on another origin.
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ""

export class ApiError extends Error {
    constructor(public status: number, public code: string, public fields?: Record<string, string>) {
        super(code)
    }
}

/** CSRF token for the signed-in control-tower session (see server/auth.ts); sent on every write. */
let csrf = ""
export const setCsrf = (t: string) => { csrf = t }

export async function api<T = { ok: true }>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${BASE}/api${path}`, {
        method: body === undefined ? "GET" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...(csrf && body !== undefined ? { "X-CSRF-Token": csrf } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> }
    if (res.status === 401 && data.error === "sign_in_required") window.dispatchEvent(new Event("tower-signin"))
    if (!res.ok) throw new ApiError(res.status, data.error ?? "error", data.fields)
    return data as T
}

export type OutboxEvent = { at: string; kind: "sms" | "crm" | "slack"; summary: string; detail: string }
export type ServerConfig = { modes: { sms: string; crm: string; notify: string }; testCode?: string; devRoutes: boolean }
