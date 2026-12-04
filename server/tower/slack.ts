/* Slack Web API client for the control tower (bot token). Method names, HTTP verbs, content types and error
   names follow docs/slack/ (crawled from docs.slack.dev). Not yet run against a live workspace. */
export class SlackError extends Error {
    constructor(public method: string, public code: string, public retryAfter?: number) { super(`Slack ${method}: ${code}${retryAfter ? ` (retry after ${retryAfter}s)` : ""}`) }
}
/** Methods the docs list as HTTP GET (query/form args only, JSON bodies are ignored). Everything else posts JSON. */
const GET_METHODS = new Set(["conversations.list", "conversations.info", "conversations.members", "users.info", "users.lookupByEmail", "users.list", "chat.getPermalink"])
export type SlackUser = { id: string; name: string; real_name?: string; deleted?: boolean; is_bot?: boolean; tz?: string; profile?: { email?: string; display_name?: string } }
export type SlackChannel = { id: string; name: string; is_private: boolean; is_member: boolean; num_members?: number }

export class SlackClient {
    constructor(public token: string, private fetchImpl: typeof fetch = fetch) {}
    async api<T = any>(method: string, args: Record<string, unknown> = {}): Promise<T> {
        const get = GET_METHODS.has(method)
        const url = `https://slack.com/api/${method}` + (get ? "?" + new URLSearchParams(Object.entries(args).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString() : "")
        const res = await this.fetchImpl(url, {
            method: get ? "GET" : "POST",
            headers: { Authorization: `Bearer ${this.token}`, ...(get ? {} : { "Content-Type": "application/json; charset=utf-8" }) },
            body: get ? undefined : JSON.stringify(args),
        })
        if (res.status === 429) throw new SlackError(method, "ratelimited", Number(res.headers.get("retry-after") ?? 1))
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
        if (!res.ok || !json.ok) throw new SlackError(method, json.error ?? `http_${res.status}`)
        return json as T
    }
    authTest() { return this.api<{ team: string; team_id: string; user: string; user_id: string; url: string }>("auth.test") }
    async listChannels(): Promise<SlackChannel[]> {
        const out: SlackChannel[] = []; let cursor: string | undefined
        do {
            const r = await this.api<{ channels: SlackChannel[]; response_metadata?: { next_cursor?: string } }>("conversations.list", { types: "public_channel,private_channel", exclude_archived: true, limit: 200, cursor })
            out.push(...r.channels); cursor = r.response_metadata?.next_cursor || undefined
        } while (cursor)
        return out.sort((a, b) => a.name.localeCompare(b.name))
    }
    join(channel: string) { return this.api("conversations.join", { channel }) }
    /** `channel` may be a user id: Slack then opens (or reuses) the bot's DM with that user and returns the DM channel id. */
    post(channel: string, text: string, blocks?: unknown[], o: { thread_ts?: string } = {}) { return this.api<{ ts: string; channel: string }>("chat.postMessage", { channel, text, blocks, unfurl_links: false, ...(o.thread_ts ? { thread_ts: o.thread_ts } : {}) }) }
    lookupByEmail(email: string) { return this.api<{ user: SlackUser }>("users.lookupByEmail", { email }).then((r) => r.user) }
    async listUsers(): Promise<SlackUser[]> {
        const out: SlackUser[] = []; let cursor: string | undefined
        do { const r = await this.api<{ members: SlackUser[]; response_metadata?: { next_cursor?: string } }>("users.list", { limit: 200, cursor }); out.push(...r.members); cursor = r.response_metadata?.next_cursor || undefined } while (cursor)
        return out
    }
    update(channel: string, ts: string, text: string, blocks?: unknown[]) { return this.api("chat.update", { channel, ts, text, blocks }) }
    delete(channel: string, ts: string) { return this.api("chat.delete", { channel, ts }) }
    ephemeral(channel: string, user: string, text: string) { return this.api("chat.postEphemeral", { channel, user, text }) }
    userInfo(user: string) { return this.api<{ user: { id: string; name: string; real_name?: string; profile?: { email?: string } } }>("users.info", { user }) }
    permalink(channel: string, ts: string) { return this.api<{ permalink: string }>("chat.getPermalink", { channel, message_ts: ts }) }
}

/** Post, retrying once after Retry-After (capped) and joining a public channel the bot isn't in yet. */
export async function postWithRecovery(c: SlackClient, channel: string, text: string, blocks: unknown[], sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)), o: { thread_ts?: string } = {}) {
    for (let attempt = 0; ; attempt++) {
        try { return await c.post(channel, text, blocks, o) } catch (e) {
            if (!(e instanceof SlackError) || attempt >= 2) throw e
            if (e.code === "ratelimited") { await sleep(Math.min(e.retryAfter ?? 1, 10) * 1000); continue }
            if (e.code === "not_in_channel") { await c.join(channel); continue }
            throw e
        }
    }
}
