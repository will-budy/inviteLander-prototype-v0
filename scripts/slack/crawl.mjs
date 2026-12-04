// Crawl the Slack docs pages this integration depends on into a provenance-stamped corpus (markdown).
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
const BASE = "https://docs.slack.dev"
const PAGES = [
    "apis/events-api/using-socket-mode", "apis/web-api/rate-limits", "authentication/tokens", "interactivity/handling-user-interaction",
    "messaging/formatting-message-text", "block-kit", "reference/block-kit/blocks", "reference/block-kit/composition-objects/text-object", "messaging", "messaging/sending-messages-using-incoming-webhooks", "reference/app-manifest",
    "reference/block-kit/block-elements/button-element", "reference/block-kit/blocks/actions-block", "reference/block-kit/blocks/context-block",
    "reference/block-kit/blocks/divider-block", "reference/block-kit/blocks/header-block", "reference/block-kit/blocks/section-block",
    "reference/interaction-payloads/block_actions-payload",
    "reference/methods/apps.connections.open", "reference/methods/auth.test", "reference/methods/chat.delete", "reference/methods/chat.getPermalink",
    "reference/methods/chat.postEphemeral", "reference/methods/chat.postMessage", "reference/methods/chat.update", "reference/methods/conversations.info",
    "reference/methods/conversations.join", "reference/methods/conversations.list", "reference/methods/conversations.members", "reference/methods/users.lookupByEmail", "reference/methods/users.info", "reference/methods/conversations.open", "reference/methods/users.list", "reference/scopes/im.write",
    "reference/scopes/channels.join", "reference/scopes/connections.write", "reference/scopes/users.read", "reference/scopes/users.read.email", "reference/scopes/channels.read", "reference/scopes/chat.write", "reference/scopes/chat.write.public", "reference/scopes/groups.read",
]
const OUT = process.argv[2] ?? "docs/slack/_sources"
await mkdir(join(OUT, "pages"), { recursive: true })
const at = new Date().toISOString(), manifest = { retrievedAt: at, source: BASE, pages: [], failures: [] }
for (const p of PAGES) {
    const url = `${BASE}/${p}`
    try {
        const res = await fetch(url, { headers: { Accept: "text/markdown", "User-Agent": "docs-corpus-crawler/1.0" } })
        if (!res.ok) throw new Error(String(res.status))
        const md = await res.text()
        await writeFile(join(OUT, "pages", p.replaceAll("/", "__") + ".md"), `<!-- source: ${url} | retrieved: ${at} -->\n${md}`)
        manifest.pages.push({ page: p, url, bytes: md.length })
    } catch (e) { manifest.failures.push({ page: p, error: String(e) }) }
    await new Promise((r) => setTimeout(r, 300))
}
await writeFile(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1))
console.log(`${manifest.pages.length} ok, ${manifest.failures.length} failed`, manifest.failures)
