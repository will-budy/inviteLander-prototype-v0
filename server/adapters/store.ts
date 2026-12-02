import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs"
import { dirname } from "node:path"
import type { InviteRequest, Store } from "../types.ts"

export class MemoryStore implements Store {
    protected rows = new Map<string, InviteRequest>()
    async get(phone: string) { return this.rows.get(phone) }
    async put(r: InviteRequest) { this.rows.set(r.phone, structuredClone(r)) }
    async list() { return [...this.rows.values()] }
}

/** Local persistence so requests survive a dev-server restart. Swap for D1/Postgres behind the same interface. */
export class JsonFileStore extends MemoryStore {
    constructor(private file: string) {
        super()
        if (existsSync(file)) for (const r of JSON.parse(readFileSync(file, "utf8")) as InviteRequest[]) this.rows.set(r.phone, r)
    }
    override async put(r: InviteRequest) {
        await super.put(r)
        mkdirSync(dirname(this.file), { recursive: true })
        const tmp = this.file + ".tmp"
        writeFileSync(tmp, JSON.stringify([...this.rows.values()], null, 2))
        renameSync(tmp, this.file)
    }
}
