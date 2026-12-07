import { useCallback, useEffect, useState, type ReactNode } from "react"
import { api, setCsrf } from "../lib/api.ts"

export type PdView = { connected: boolean; demo: boolean; domain?: string; user?: { name: string; email: string; company?: string }; mapping: null | { labels: number; fields: number; setupAt: string }; forwardSubmissions: boolean; meter?: { calls: number; tokens: number; dailyLeft?: number; burstRemaining?: number; burstLimit?: number }; remembered: boolean }
export type Rule = { id: string; name: string; enabled: boolean; events: ("new" | "updated")[]; tracks: ("invite" | "senior-living")[]; verifiedOnly: boolean; channel: string; channelName: string; templateId: string }
export type Template = { id: string; name: string; header: string; showContact: boolean; showOwner: boolean; fieldIds: string[]; buttons: ("open" | "claim" | "archive")[]; footer: boolean }
export type SlackView = { connected: boolean; demo: boolean; team?: string; bot?: string; buttons: string; buttonsConfigured: boolean; socketError?: string; rules: Rule[]; templates: Template[]; activeRules: number }
export type TowerState = { pipedrive: PdView; slack: SlackView; fieldSpecs: number }
export type Row = { id: string; title: string; track: string; unverified: boolean; ownerId: number | null; ownerName: string; labels: string[]; createdAt: string; updatedAt: string; archived: boolean; url: string; person: { id: number | null; name: string; email: string; phone: string }; answers: Record<string, string>; answerSource: string }
export type ActionDef = { key: string; label: string; method: string; path: string; danger?: boolean; needs?: string; tokens: number; scopes: string[] }
export type Delivery = { id: string; at: string; kind: "message" | "action"; ruleName?: string; channel: string; channelName: string; leadId?: string; title: string; status: "sent" | "failed" | "queued"; error?: string; attempts: number; ts?: string; permalink?: string; purpose?: string; recipient?: string; note?: string; threadTs?: string; mention?: string }

export const t = (path: string, body?: unknown) => api<any>("/tower" + path, body)
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

export type Me = { enabled: boolean; loginConfigured: boolean; user: null | { id: number; email: string; name: string; role: "viewer" | "agent" | "admin" }; csrf: string | null }
/** Who is signed in. `enabled: false` means development mode (no sign-in, local admin). */
export function useMe() {
    const [me, setMe] = useState<Me | null>(null)
    const load = useCallback(async () => { try { const m = await api<Me>("/auth/me"); setCsrf(m.csrf ?? ""); setMe(m) } catch { setMe(null) } }, [])
    useEffect(() => { void load(); const f = () => void load(); window.addEventListener("tower-signin", f); return () => window.removeEventListener("tower-signin", f) }, [load])
    return { me, reload: load }
}
export const canDo = (me: Me | null, role: "viewer" | "agent" | "admin") => !me?.user ? false : ({ viewer: 1, agent: 2, admin: 3 })[me.user.role] >= ({ viewer: 1, agent: 2, admin: 3 })[role]

export function useTowerState() {
    const [state, setState] = useState<TowerState | null>(null)
    const refresh = useCallback(async () => { try { setState(await t("/state")) } catch { setState(null) } }, [])
    useEffect(() => { void refresh() }, [refresh])
    return { state, refresh }
}

export function Toast({ msg, kind, onClose }: { msg: string; kind: "ok" | "err"; onClose: () => void }) {
    useEffect(() => { const id = setTimeout(onClose, kind === "err" ? 8000 : 3500); return () => clearTimeout(id) }, [msg, kind, onClose])
    return <div className={`tw-toast ${kind}`} role="status" onClick={onClose}>{msg}</div>
}
export function useToast() {
    const [toast, set] = useState<{ msg: string; kind: "ok" | "err" } | null>(null)
    return { toast, ok: (msg: string) => set({ msg, kind: "ok" }), err: (e: unknown) => set({ msg: errText(e), kind: "err" }), close: () => set(null) }
}
export const Chip = ({ kind = "mute", children }: { kind?: "ok" | "err" | "warn" | "mute" | "blue"; children: ReactNode }) => <span className={`tw-chip ${kind}`}>{children}</span>
export const when = (s?: string) => (s ? new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z").toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "")
