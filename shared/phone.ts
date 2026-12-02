/* Phone helpers shared by the page and the API, so "complete" and "allowed" can never disagree.
   Only countries whose mobile numbers have one fixed length, so a complete number is never a guess.
   [flag, name, code, digits, grouping, placeholder, drops a leading 0] */
export type Country = [string, string, string, number, "nanp" | number[], string, boolean?]

export const COUNTRIES: Country[] = [
    ["🇺🇸", "United States", "1", 10, "nanp", "(555) 555-0123"],
    ["🇨🇦", "Canada", "1", 10, "nanp", "(555) 555-0123"],
    ["🇬🇧", "United Kingdom", "44", 10, [4, 6], "7400 123456", true],
    ["🇯🇵", "Japan", "81", 10, [2, 4, 4], "90 1234 5678", true],
    ["🇮🇳", "India", "91", 10, [5, 5], "98765 43210", true],
    ["🇫🇷", "France", "33", 9, [1, 2, 2, 2, 2], "6 12 34 56 78", true],
    ["🇦🇺", "Australia", "61", 9, [3, 3, 3], "412 345 678", true],
]

export function digits(v: string, c: Country): string {
    v = v.replace(/\D/g, "")
    if (v.indexOf(c[2]) === 0 && v.length > c[3]) v = v.slice(c[2].length) // typed or pasted with the country code
    if (c[6] && v[0] === "0") v = v.slice(1) // the national 0 prefix isn't dialled from abroad
    return v.slice(0, c[3])
}

export function pretty(d: string, c: Country): string {
    const g = c[4]
    if (g === "nanp") return d.length < 4 ? d : d.length < 7 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
    const out: string[] = []
    for (let k = 0, at = 0; k < g.length && at < d.length; at += g[k], k++) out.push(d.slice(at, at + g[k]))
    return out.join(" ")
}

export const complete = (d: string, c: Country) => d.length === c[3] && (c[4] !== "nanp" || /^[2-9]\d{2}[2-9]\d{6}$/.test(d))

/** Server-side check of an E.164 number against the supported countries. */
export function isAllowedPhone(e164: string): boolean {
    const m = /^\+(\d{1,3})(\d+)$/.exec(e164)
    if (!m) return false
    return COUNTRIES.some((c) => {
        if (!e164.startsWith("+" + c[2])) return false
        const national = e164.slice(1 + c[2].length)
        return national.length === c[3] && complete(national, c)
    })
}
