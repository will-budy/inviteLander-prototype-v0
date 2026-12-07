/* Durable state: one SQLite file (node:sqlite, no extra dependency). The SQL is plain and portable so a Postgres adapter
   can replace this class later. Migrations are append-only and run at open. */
import { DatabaseSync } from "node:sqlite"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"

export const MIGRATIONS: string[] = [
    // 1: requests, key/value settings, delivery history
    `CREATE TABLE requests (key TEXT PRIMARY KEY, id TEXT NOT NULL, json TEXT NOT NULL, updated_at TEXT NOT NULL);
     CREATE INDEX requests_id ON requests(id);
     CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
     CREATE TABLE deliveries (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, at TEXT NOT NULL, lead_id TEXT, purpose TEXT, status TEXT, json TEXT NOT NULL);
     CREATE INDEX deliveries_lead ON deliveries(lead_id);`,
    // 2: outbox jobs + leader lease
    `CREATE TABLE jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, key TEXT UNIQUE NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL, lease_until INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
     CREATE INDEX jobs_due ON jobs(status, next_at);
     CREATE TABLE lease (name TEXT PRIMARY KEY, holder TEXT NOT NULL, until INTEGER NOT NULL);`,
    // 3: health alerts
    `CREATE TABLE alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT UNIQUE NOT NULL, severity TEXT NOT NULL, message TEXT NOT NULL, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'open', notified_at INTEGER NOT NULL DEFAULT 0);`,
    // 4: identity, sessions, audit, settings history
    `CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, slack_id TEXT, pd_user_id INTEGER, role TEXT NOT NULL, created_at TEXT NOT NULL, last_login TEXT);
     CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, csrf TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL);
     CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, ip TEXT, status INTEGER, detail TEXT);
     CREATE TABLE settings_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, kind TEXT NOT NULL, json TEXT NOT NULL);`,
    // 5: lead timeline, saved views, funnel analytics, outbound messages
    `CREATE TABLE lead_events (id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id TEXT NOT NULL, at TEXT NOT NULL, kind TEXT NOT NULL, actor TEXT, data TEXT);
     CREATE INDEX lead_events_lead ON lead_events(lead_id, id);
     CREATE INDEX lead_events_kind ON lead_events(kind, at);
     CREATE TABLE saved_views (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT NOT NULL, json TEXT NOT NULL);
     CREATE TABLE funnel_events (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, sid TEXT NOT NULL, set_id TEXT, step TEXT NOT NULL, detail TEXT);
     CREATE TABLE messages (id TEXT PRIMARY KEY, lead_id TEXT, direction TEXT, kind TEXT, to_addr TEXT, provider_id TEXT, status TEXT, at TEXT, json TEXT);`,
    // 6: request lifecycle + public status tokens; message lookups
    `CREATE TABLE lifecycle (req_id TEXT PRIMARY KEY, lead_id TEXT, req_key TEXT NOT NULL, state TEXT NOT NULL, token TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, invited_at TEXT);
     CREATE INDEX lifecycle_lead ON lifecycle(lead_id);
     CREATE INDEX messages_lead ON messages(lead_id);
     CREATE INDEX messages_provider ON messages(provider_id);`,
]

export class Db {
    readonly raw: DatabaseSync
    private kvCache = new Map<string, string>()
    constructor(public readonly path: string = ":memory:") {
        if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true })
        this.raw = new DatabaseSync(path)
        this.raw.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")
        this.migrate()
    }
    get version(): number { return (this.raw.prepare("PRAGMA user_version").get() as { user_version: number }).user_version }
    private migrate() {
        for (let v = this.version; v < MIGRATIONS.length; v++) {
            this.tx(() => { this.raw.exec(MIGRATIONS[v]!); this.raw.exec(`PRAGMA user_version = ${v + 1}`) })
        }
    }
    run(sql: string, ...p: unknown[]) { return this.raw.prepare(sql).run(...(p as never[])) }
    all<T = Record<string, unknown>>(sql: string, ...p: unknown[]): T[] { return this.raw.prepare(sql).all(...(p as never[])) as T[] }
    get<T = Record<string, unknown>>(sql: string, ...p: unknown[]): T | undefined { return this.raw.prepare(sql).get(...(p as never[])) as T | undefined }
    tx<T>(fn: () => T): T {
        this.raw.exec("BEGIN IMMEDIATE")
        try { const r = fn(); this.raw.exec("COMMIT"); return r } catch (e) { this.raw.exec("ROLLBACK"); throw e }
    }
    kvGet<T = unknown>(k: string): T | undefined { const r = this.get<{ v: string }>("SELECT v FROM kv WHERE k = ?", k); return r ? (JSON.parse(r.v) as T) : undefined }
    /** Writes only when the serialized value changed since the last write from this process. */
    kvSet(k: string, v: unknown): boolean {
        const s = JSON.stringify(v); if (this.kvCache.get(k) === s) return false
        this.run("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, s); this.kvCache.set(k, s); return true
    }
    kvDel(k: string) { this.run("DELETE FROM kv WHERE k = ?", k); this.kvCache.delete(k) }
    close() { this.raw.close() }
}
