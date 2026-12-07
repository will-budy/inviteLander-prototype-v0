/* In-memory Slack Web API (fetch implementation) for demo mode and tests. Mirrors the documented request/response
   shapes and the error names the tower must handle (not_in_channel, channel_not_found, ratelimited). */
type Json = Record<string, any>
export type FakeMessage = { channel: string; channelName: string; ts: string; text: string; blocks: unknown[]; updated?: boolean; thread_ts?: string; dmUser?: string }
import { readFileSync } from "node:fs"
const SCOPES: Record<string, string[]> = Object.fromEntries((JSON.parse(readFileSync(new URL("../../docs/slack/index/methods.json", import.meta.url), "utf8")).methods as { method: string; botScopes: string[] }[]).map((m) => [m.method, m.botScopes]))
export function fakeSlack(opts: {
    /** Scopes the token lacks: methods needing only these answer missing_scope, like a restricted app. */
    missingScopes?: string[]
    inject?: (method: string, n: number) => Response | undefined
} = {}) {
    let calls = 0
    const channels = [
        { id: "C01LEADS", name: "leads", is_private: false, is_member: true, num_members: 12 },
        { id: "C02SENIOR", name: "senior-living-leads", is_private: false, is_member: false, num_members: 5 },
        { id: "C03SALES", name: "sales", is_private: false, is_member: true, num_members: 20 },
        { id: "G04PRIV", name: "exec-private", is_private: true, is_member: true, num_members: 3 },
    ]
    const users: Record<string, Json> = {
        U_WILL: { id: "U_WILL", name: "will", real_name: "Will Olson", profile: { email: "will@budy.bot" } },
        U_JAE: { id: "U_JAE", name: "jae", real_name: "Jae Park", profile: { email: "jae@budy.bot" } },
        U_GUEST: { id: "U_GUEST", name: "guest", real_name: "Guest", profile: { email: "guest@elsewhere.com" } },
        U_JEFE: { id: "U_JEFE", name: "el-jefe", real_name: "El Jefe", tz: "America/Los_Angeles", profile: { email: "jefe@budy.bot", display_name: "el-jefe" } },
    }
    const messages: FakeMessage[] = []; const ephemerals: { channel: string; user: string; text: string }[] = []
    let ts = 1_700_000_000, throttle = 0
    const j = (status: number, body: Json, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } })
    const fail = (error: string) => j(200, { ok: false, error })
    const handler = async (url: string, init: RequestInit = {}): Promise<Response> => {
        const u = new URL(url), method = u.pathname.replace("/api/", ""), verb = String(init.method ?? "GET")
        const auth = (init.headers as Record<string, string> | undefined)?.Authorization
        calls++
        const injected = opts.inject?.(method, calls); if (injected) return injected
        if (!auth?.startsWith("Bearer ")) return fail("not_authed")
        const need = SCOPES[method] ?? []
        if (opts.missingScopes?.length && need.length && need.every((s) => opts.missingScopes!.includes(s))) return j(200, { ok: false, error: "missing_scope", needed: need.join(",") })
        if (auth === "Bearer xoxb-invalid") return fail("invalid_auth")
        const args: Json = verb === "GET" ? Object.fromEntries(u.searchParams) : init.body ? JSON.parse(String(init.body)) : {}
        const ch = () => channels.find((c) => c.id === args.channel || c.name === String(args.channel ?? "").replace(/^#/, ""))
        if (throttle > 0 && method === "chat.postMessage") { throttle--; return j(429, { ok: false, error: "ratelimited" }, { "retry-after": "0" }) }
        switch (method) {
            case "auth.test": return j(200, { ok: true, url: "https://demo.slack.com/", team: "Demo Workspace", user: "budy-bot", team_id: "T_DEMO", user_id: "U_BOT" })
            case "conversations.list": return j(200, { ok: true, channels: channels.map(({ ...c }) => c), response_metadata: { next_cursor: "" } })
            case "conversations.info": { const c = ch() as Json | undefined; return c ? j(200, { ok: true, channel: { is_archived: false, ...c } }) : fail("channel_not_found") }
            case "conversations.join": { const c = ch(); if (!c) return fail("channel_not_found"); if (c.is_private) return fail("method_not_supported_for_channel_type"); c.is_member = true; return j(200, { ok: true, channel: c }) }
            case "chat.postMessage": {
                if (!args.channel) return fail("channel_not_found")
                // A user id as `channel` opens the bot's DM with that user (documented); the reply carries the DM channel id.
                const dmUser = users[String(args.channel)] ?? Object.values(users).find((x) => "D_" + x.id === args.channel)
                const c = dmUser ? { id: "D_" + dmUser.id, name: "dm-" + dmUser.name, is_member: true } : ch()
                if (!c) return fail("channel_not_found"); if (!c.is_member) return fail("not_in_channel")
                if (!args.text && !args.blocks) return fail("no_text")
                const m: FakeMessage = { channel: c.id, channelName: c.name, ts: `${ts++}.000100`, text: String(args.text ?? ""), blocks: (args.blocks as unknown[]) ?? [], ...(args.thread_ts ? { thread_ts: String(args.thread_ts) } : {}), ...(dmUser ? { dmUser: dmUser.id } : {}) }
                messages.unshift(m); return j(200, { ok: true, channel: c.id, ts: m.ts, message: { text: m.text } })
            }
            case "chat.update": { const m = messages.find((x) => x.channel === args.channel && x.ts === args.ts); if (!m) return fail("message_not_found"); Object.assign(m, { text: String(args.text ?? m.text), blocks: (args.blocks as unknown[]) ?? m.blocks, updated: true }); return j(200, { ok: true, channel: m.channel, ts: m.ts, text: m.text, message: { text: m.text, type: "message" } }) }
            case "chat.delete": { const i = messages.findIndex((x) => x.channel === args.channel && x.ts === args.ts); if (i < 0) return fail("message_not_found"); messages.splice(i, 1); return j(200, { ok: true, channel: args.channel, ts: args.ts }) }
            case "chat.postEphemeral": ephemerals.unshift({ channel: String(args.channel), user: String(args.user), text: String(args.text) }); return j(200, { ok: true, message_ts: `${ts++}.000200` })
            case "chat.getPermalink": return j(200, { ok: true, channel: args.channel, permalink: `https://demo.slack.com/archives/${args.channel}/p${String(args.message_ts).replace(".", "")}` })
            case "users.list": return j(200, { ok: true, members: Object.values(users), response_metadata: { next_cursor: "" } })
            case "users.info": { const x = users[String(args.user)]; return x ? j(200, { ok: true, user: x }) : fail("user_not_found") }
            case "users.lookupByEmail": { const x = Object.values(users).find((y) => y.profile.email === args.email); return x ? j(200, { ok: true, user: x }) : fail("users_not_found") }
            case "apps.connections.open": return auth.startsWith("Bearer xapp-") ? j(200, { ok: true, url: "wss://wss.slack.test/link/?ticket=demo" }) : fail("not_allowed_token_type")
        }
        return fail("unknown_method")
    }
    return { fetch: handler as unknown as typeof fetch, channels, messages, ephemerals, throttleNext: (n: number) => { throttle = n } }
}
