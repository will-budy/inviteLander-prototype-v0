import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs"
import { dirname } from "node:path"
import type { InviteRequest, Store } from "../types.ts"

export class MemoryStore implements Store {
    protected rows = new Map<string, InviteRequest>()
    async get(key: string) { return this.rows.get(key) }
    async put(r: InviteRequest) { this.rows.set(r.key, structuredClone(r)) }
    async list() { return [...this.rows.values()] }
    async delete(key: string) { this.rows.delete(key) }
}

/** Local persistence so requests survive a dev-server restart. Swap for D1/Postgres behind the same interface. */
export class JsonFileStore extends MemoryStore {
    constructor(private file: string) {
        super()
        if (existsSync(file)) {
            // Earlier prototype builds saved requests keyed by phone with no `key`/`verified`; carry them forward.
            for (const r of JSON.parse(readFileSync(file, "utf8")) as (Omit<InviteRequest, "key" | "verified"> & Partial<Pick<InviteRequest, "key" | "verified">>)[]) {
                const key = r.key ?? r.phone
                if (key) this.rows.set(key, { ...r, key, verified: r.verified ?? true })
            }
        }
    }
    override async put(r: InviteRequest) {
        await super.put(r)
        mkdirSync(dirname(this.file), { recursive: true })
        const tmp = this.file + ".tmp"
        writeFileSync(tmp, JSON.stringify([...this.rows.values()], null, 2))
        renameSync(tmp, this.file)
    }
    override async delete(key: string) { await super.delete(key); await this.flush() }
    private async flush() { mkdirSync(dirname(this.file), { recursive: true }); const tmp = this.file + ".tmp"; writeFileSync(tmp, JSON.stringify([...this.rows.values()], null, 2)); renameSync(tmp, this.file) }
}
