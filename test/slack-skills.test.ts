import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"

/* Validates the Slack skills and the tower's Slack constants against the crawled docs.slack.dev pages. */
const root = new URL("../", import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), "utf8")
const page = (n: string) => read(`docs/slack/_sources/pages/${n}.md`).replace(/\s+/g, " ")
const M: { method: string; http: string; contentTypes: string[]; botScopes: string[] }[] = JSON.parse(read("docs/slack/index/methods.json")).methods
const m = (n: string) => M.find((x) => x.method === n)
const skills = readdirSync(new URL(".claude/skills/", root)).filter((d) => /^(slack-|invite-control)/.test(d)).map((d) => ({ d, text: read(`.claude/skills/${d}/SKILL.md`) }))

test("every Slack method a skill or the tower names exists in the method index", () => {
    const names = new Set<string>()
    for (const s of skills) for (const x of s.text.matchAll(/\b((?:chat|conversations|users|apps|auth)\.[a-zA-Z]+(?:\.[a-z]+)?)\b/g)) names.add(x[1]!)
    for (const x of read("server/tower/slack.ts").matchAll(/"((?:chat|conversations|users|apps|auth)\.[a-zA-Z]+(?:\.[a-z]+)?)"/g)) names.add(x[1]!)
    assert.ok(names.size >= 10)
    assert.deepEqual([...names].filter((n) => !m(n)), [])
})

test("verbs, content types and scopes quoted in slack-api-core match the index", () => {
    for (const n of ["conversations.list", "conversations.info", "conversations.members", "users.info", "users.lookupByEmail", "chat.getPermalink"]) assert.equal(m(n)?.http, "GET", n)
    for (const n of ["chat.postMessage", "chat.update", "chat.postEphemeral", "conversations.join", "auth.test", "apps.connections.open"]) { assert.equal(m(n)?.http, "POST", n); assert.ok(m(n)!.contentTypes.includes("application/json"), n) }
    assert.deepEqual(m("conversations.list")!.contentTypes, ["application/x-www-form-urlencoded"])
    assert.ok(m("chat.postMessage")!.botScopes.includes("chat:write") && m("chat.update")!.botScopes.includes("chat:write"))
    assert.ok(["channels:read", "groups:read"].every((s) => m("conversations.list")!.botScopes.includes(s)))
    assert.ok(m("conversations.join")!.botScopes.includes("channels:join") && m("users.info")!.botScopes.includes("users:read"))
    assert.ok(m("users.lookupByEmail")!.botScopes.includes("users:read.email"))
})

test("the tower's GET-method list is exactly the set the index says are GET (among those it can call)", () => {
    const src = read("server/tower/slack.ts").match(/GET_METHODS = new Set\(\[([^\]]*)\]\)/)![1]!
    const declared = [...src.matchAll(/"([^"]+)"/g)].map((x) => x[1]!)
    for (const n of declared) assert.equal(m(n)?.http, "GET", n)
    for (const x of M.filter((x) => x.http === "GET")) assert.ok(declared.includes(x.method), `${x.method} is GET in the docs but not in GET_METHODS`)
})

test("Block Kit and message limits used in messages.ts appear in the docs", () => {
    assert.match(page("reference__block-kit__blocks__header-block"), /Maximum length for the `text` in this field is 150 characters/)
    assert.match(page("reference__block-kit__blocks__section-block"), /Maximum number of items is 10/)
    assert.match(page("reference__block-kit__blocks__section-block"), /maximum length is 3000 characters/)
    assert.match(page("reference__block-kit__blocks__section-block"), /maximum length for the `text` in each item is 2000 characters/i)
    assert.match(page("reference__block-kit__blocks__actions-block"), /maximum of 25 elements/)
    assert.match(page("reference__block-kit__block-elements__button-element"), /Maximum length is 2000 characters/)
    assert.match(page("reference__block-kit__block-elements__button-element"), /Maximum length is 3000 characters/)
    assert.match(page("block-kit"), /up to 50 blocks in each message/)
    assert.match(page("reference__methods__chat.postMessage"), /no more than 40,000 characters/)
})

test("rate-limit, error and Socket Mode facts quoted in the skills appear in the docs", () => {
    const rl = page("apis__web-api__rate-limits")
    for (const f of ["Retry-After", "HTTP 429 Too Many Requests", "20+ per minute", "50+ per minute", "100+ per minute", "one message per second per channel"]) assert.ok(rl.includes(f), f)
    const pm = page("reference__methods__chat.postMessage")
    for (const e of ["not_in_channel", "channel_not_found", "ratelimited", "invalid_auth", "no_text"]) assert.ok(pm.includes(e), e)
    const sm = page("apis__events-api__using-socket-mode")
    for (const f of ["hello", "envelope_id", "refresh_requested", "link_disabled", "up to_10".replace("_", " "), "app-level token", "Authorization: Bearer xapp-"]) assert.ok(sm.includes(f), f)
    assert.match(page("interactivity__handling-user-interaction"), /within 3 seconds/)
    assert.match(page("reference__scopes__connections.write"), /Socket Mode/)
    assert.match(page("reference__methods__users.info"), /users:read.email/)
    assert.ok(page("reference__interaction-payloads__block_actions-payload").includes("response_url"))
    assert.ok(page("authentication__tokens").includes("xoxb-") && page("authentication__tokens").includes("xapp-"))
})

test("the app manifest shown in the UI uses documented manifest fields and the scopes the tower needs", () => {
    const ui = read("src/tower/Slack.tsx")
    const manifest = page("reference__app-manifest")
    for (const f of ["socket_mode_enabled", "is_enabled", "bot_user", "scopes"]) assert.ok(manifest.includes(f), f)
    for (const s of ["chat:write", "channels:read", "groups:read", "channels:join", "users:read", "users:read.email"]) assert.ok(ui.includes(`"${s}"`), s)
})
