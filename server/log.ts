/* Structured JSON-lines logging. LOG_LEVEL=debug|info|warn|error|silent (default info; tests may set silent). */
type Level = "debug" | "info" | "warn" | "error"
const ORDER: Record<Level | "silent", number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 }
const SECRET = /(token|secret|password|authorization|cookie)/i
export const redact = (v: unknown, depth = 0): unknown => {
    if (depth > 5 || v == null) return v
    if (Array.isArray(v)) return v.map((x) => redact(x, depth + 1))
    if (typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, SECRET.test(k) ? "[redacted]" : redact(x, depth + 1)]))
    return v
}
export function createLogger(opts: { level?: string; sink?: (line: string) => void } = {}) {
    const min = ORDER[(opts.level ?? process.env.LOG_LEVEL ?? "info") as keyof typeof ORDER] ?? 20, sink = opts.sink ?? ((l: string) => process.stderr.write(l + "\n"))
    const emit = (level: Level, msg: string, fields: Record<string, unknown> = {}) => { if (ORDER[level] >= min) sink(JSON.stringify({ t: new Date().toISOString(), level, msg, ...(redact(fields) as object) })) }
    const err = (e: unknown) => (e instanceof Error ? { err: e.message } : e == null ? {} : { err: String(e) })
    return { debug: (m: string, f?: Record<string, unknown>) => emit("debug", m, f), info: (m: string, f?: Record<string, unknown>) => emit("info", m, f), warn: (m: string, f?: Record<string, unknown>) => emit("warn", m, f), error: (m: string, e?: unknown, f?: Record<string, unknown>) => emit("error", m, { ...err(e), ...f }) }
}
export type Logger = ReturnType<typeof createLogger>
export const logger = createLogger()
