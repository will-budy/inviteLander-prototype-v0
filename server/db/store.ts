import { existsSync, readFileSync } from "node:fs"
import type { InviteRequest, Store } from "../types.ts"
import type { Db } from "./db.ts"

/** Requests in SQLite. On first use an old `.data/requests.json` is imported once (kept on disk, never rewritten). */
export class SqliteStore implements Store {
    constructor(private db: Db, legacyFile?: string) {
        if (legacyFile && existsSync(legacyFile) && !db.kvGet("migrated.requests")) {
            db.tx(() => {
                for (const r of JSON.parse(readFileSync(legacyFile, "utf8")) as (Omit<InviteRequest, "key" | "verified"> & Partial<Pick<InviteRequest, "key" | "verified">>)[]) {
                    const key = r.key ?? r.phone; if (key) this.write({ ...r, key, verified: r.verified ?? true } as InviteRequest)
                }
                db.kvSet("migrated.requests", new Date().toISOString())
            })
        }
    }
    private write(r: InviteRequest) { this.db.run("INSERT INTO requests (key, id, json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET id = excluded.id, json = excluded.json, updated_at = excluded.updated_at", r.key, r.id, JSON.stringify(r), r.updatedAt) }
    async get(key: string) { const r = this.db.get<{ json: string }>("SELECT json FROM requests WHERE key = ?", key); return r ? (JSON.parse(r.json) as InviteRequest) : undefined }
    async put(r: InviteRequest) { this.write(r) }
    async list() { return this.db.all<{ json: string }>("SELECT json FROM requests ORDER BY updated_at").map((x) => JSON.parse(x.json) as InviteRequest) }
    async byId(id: string) { const r = this.db.get<{ json: string }>("SELECT json FROM requests WHERE id = ?", id); return r ? (JSON.parse(r.json) as InviteRequest) : undefined }
    async delete(key: string) { this.db.run("DELETE FROM requests WHERE key = ?", key) }
}
