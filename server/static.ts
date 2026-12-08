/* Serves the built SPA (vite build -> dist/) from the API process, so one container serves the lander, the tower and /status/:token.
   Real files are served as-is (hashed assets are immutable); any other GET that is not /api falls back to index.html. */
import { existsSync, readFileSync, statSync } from "node:fs"
import { extname, join, normalize, resolve, sep } from "node:path"
import type { MiddlewareHandler } from "hono"

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".map": "application/json" }

export function staticSpa(dir: string): MiddlewareHandler {
    const root = resolve(dir), index = join(root, "index.html")
    return async (c, next) => {
        if (c.req.method !== "GET" && c.req.method !== "HEAD") return next()
        const path = decodeURIComponent(new URL(c.req.url).pathname)
        if (path.startsWith("/api/") || path === "/api") return next()
        const file = normalize(join(root, path))
        if (file !== root && !file.startsWith(root + sep)) return c.text("Not found", 404)   // path traversal
        const hit = existsSync(file) && statSync(file).isFile()
        const target = hit ? file : extname(path) ? null : index   // a missing asset is a real 404; a missing page is the SPA
        if (!target || !existsSync(target)) return c.text("Not found", 404)
        const asset = hit && path.startsWith("/assets/")
        return new Response(c.req.method === "HEAD" ? null : new Uint8Array(readFileSync(target)), { status: 200, headers: { "Content-Type": TYPES[extname(target)] ?? "application/octet-stream", "Cache-Control": asset ? "public, max-age=31536000, immutable" : "no-cache", "X-Content-Type-Options": "nosniff" } })
    }
}
