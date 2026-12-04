/* Slack Socket Mode runner: lets button clicks reach a LOCAL app with no public URL (docs: apis/events-api/using-socket-mode).
   apps.connections.open (app-level token xapp-…) -> wss URL -> hello -> envelopes that must each be acknowledged with
   their envelope_id -> disconnect/refresh messages mean reconnect. */
export type SocketStatus = "off" | "connecting" | "connected" | "reconnecting" | "error"
type WS = { onopen: ((e: unknown) => void) | null; onmessage: ((e: { data: unknown }) => void) | null; onclose: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; send(d: string): void; close(): void }
export class SocketRunner {
    status: SocketStatus = "off"; lastError = ""; private ws?: WS; private stopped = true; private tries = 0
    constructor(private o: {
        appToken: string; fetchImpl?: typeof fetch; WebSocketImpl?: new (url: string) => WS
        onInteractive: (payload: any) => Promise<void> | void; onStatus?: (s: SocketStatus) => void; backoffMs?: (n: number) => number
    }) {}
    private set(s: SocketStatus) { this.status = s; this.o.onStatus?.(s) }
    async start() { this.stopped = false; await this.connect() }
    stop() { this.stopped = true; this.ws?.close(); this.set("off") }
    private async connect() {
        this.set(this.tries ? "reconnecting" : "connecting")
        try {
            const res = await (this.o.fetchImpl ?? fetch)("https://slack.com/api/apps.connections.open", { method: "POST", headers: { Authorization: `Bearer ${this.o.appToken}`, "Content-Type": "application/x-www-form-urlencoded" } })
            const j = (await res.json()) as { ok: boolean; url?: string; error?: string }
            if (!j.ok || !j.url) throw new Error(j.error ?? "apps.connections.open failed")
            const Ctor = this.o.WebSocketImpl ?? (globalThis as any).WebSocket
            if (!Ctor) throw new Error("no WebSocket implementation (Node 22+ has one)")
            const ws: WS = new Ctor(j.url); this.ws = ws
            ws.onmessage = (e) => this.onMessage(ws, String(e.data))
            ws.onclose = () => { if (!this.stopped) this.retry() }
            ws.onerror = () => { this.lastError = "websocket error" }
        } catch (e) { this.lastError = e instanceof Error ? e.message : String(e); this.set("error"); if (!this.stopped) this.retry() }
    }
    private retry() { this.tries++; const ms = this.o.backoffMs?.(this.tries) ?? Math.min(30_000, 1000 * 2 ** Math.min(this.tries, 5)); setTimeout(() => !this.stopped && this.connect(), ms) }
    private onMessage(ws: WS, raw: string) {
        let m: any; try { m = JSON.parse(raw) } catch { return }
        if (m.type === "hello") { this.tries = 0; this.set("connected"); return }
        if (m.type === "disconnect") { ws.close(); return } // warning / refresh_requested / link_disabled: reconnect via onclose
        if (m.envelope_id) ws.send(JSON.stringify({ envelope_id: m.envelope_id })) // acknowledge every envelope
        if (m.type === "interactive") Promise.resolve(this.o.onInteractive(m.payload)).catch((e) => { this.lastError = String(e) })
    }
}
