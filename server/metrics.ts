/* Tiny Prometheus-style metrics: counters with labels in memory (per process), gauges supplied at render time. */
export class Metrics {
    private c = new Map<string, number>()
    inc(name: string, labels: Record<string, string> = {}, by = 1) { const k = name + fmt(labels); this.c.set(k, (this.c.get(k) ?? 0) + by) }
    get(name: string, labels: Record<string, string> = {}) { return this.c.get(name + fmt(labels)) ?? 0 }
    render(gauges: Record<string, number> = {}): string {
        const lines = [...this.c.entries()].sort().map(([k, v]) => `${k} ${v}`)
        for (const [k, v] of Object.entries(gauges).sort()) lines.push(`${k} ${v}`)
        return lines.join("\n") + "\n"
    }
}
/** Process-wide registry (one API process). */
export const metrics = new Metrics()
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")
const fmt = (l: Record<string, string>) => { const e = Object.entries(l); return e.length ? `{${e.map(([k, v]) => `${k}="${esc(v)}"`).join(",")}}` : "" }
