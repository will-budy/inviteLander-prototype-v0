// Crawl Pipedrive's public API reference into a raw, provenance-stamped corpus.
// Source of truth: each entity page embeds its OpenAPI-derived data in __NEXT_DATA__ (props.pageProps.entity),
// including per-version parameters, request bodies and token cost. We also keep the rendered markdown for cross-checks.
// Usage: node scripts/pipedrive/crawl.mjs [outDir]
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"

const BASE = "https://developers.pipedrive.com"
const OUT = process.argv[2] ?? "docs/pipedrive/_sources"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const get = async (url, accept) => {
    const res = await fetch(url, { headers: { "User-Agent": "docs-corpus-crawler/1.0", ...(accept ? { Accept: accept } : {}) } })
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return res.text()
}

const sitemap = await get(`${BASE}/sitemap.xml`)
const urls = [...sitemap.matchAll(/<loc>([^<]*\/docs\/api\/v1[^<]*)<\/loc>/g)].map((m) => m[1])
const retrievedAt = new Date().toISOString()
const manifest = { retrievedAt, source: BASE, sitemapUrls: urls, entities: [], failures: [] }

for (const url of urls) {
    const name = url.endsWith("/v1") ? "_root" : url.split("/").pop()
    try {
        const html = await get(url)
        const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
        if (!m) throw new Error("no __NEXT_DATA__")
        const pp = JSON.parse(m[1]).props.pageProps
        const tag = (pp.tags ?? []).find((t) => t.name === name)
        await writeFile(join(OUT, "entities", `${name}.json`), JSON.stringify({ url, retrievedAt, entity: pp.entity ?? null, tag: tag ?? null }, null, 1))
        const md = await get(url, "text/markdown")
        await writeFile(join(OUT, "pages", `${name}.md`), `<!-- source: ${url} | retrieved: ${retrievedAt} -->\n${md}`)
        manifest.entities.push({ name, url, operations: Object.values(pp.entity?.paths ?? {}).flat().length, markdownBytes: md.length })
        console.log("ok", name)
    } catch (e) {
        manifest.failures.push({ name, url, error: String(e) })
        console.log("FAIL", name, String(e))
    }
    await sleep(400)
}
await writeFile(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1))
console.log(`${manifest.entities.length} ok, ${manifest.failures.length} failed`)
