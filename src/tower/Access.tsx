import { useCallback, useEffect, useState } from "react"
import { Chip, t, when } from "./shared.tsx"

type Toasts = { ok: (m: string) => void; err: (e: unknown) => void }
type U = { id: number; email: string; name: string; role: string; lastLogin: string | null }
type A = { id: number; at: string; actor: string; action: string; target: string | null; status: number | null; detail: any }

/** Admin only: who can do what, the audit trail, and one-click Slack / Pipedrive installs. */
export function AccessTab({ onToast }: { onToast: Toasts }) {
    const [users, setUsers] = useState<U[]>([]); const [audit, setAudit] = useState<A[]>([]); const [open, setOpen] = useState<number | null>(null)
    const load = useCallback(() => { t("/users").then((r) => setUsers(r.users)).catch(onToast.err); t("/audit?limit=200").then((r) => setAudit(r.audit)).catch(onToast.err) }, [])
    useEffect(load, [load])
    const setRole = (id: number, role: string) => t("/users/role", { id, role }).then(() => { onToast.ok("Role updated"); load() }).catch(onToast.err)
    const install = (kind: "slack" | "pipedrive") => t(`/${kind}/oauth/start`).then((r) => { location.href = r.url }).catch(onToast.err)
    return (
        <div className="tw-panel">
            <h3>People</h3>
            <p className="tw-sub">Viewers can read. Agents can also work the queue (claim, assign, archive, resend). Admins configure integrations, rules and people. A role change applies on the person's next click.</p>
            <table className="tw-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th></tr></thead><tbody>
                {users.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><select className="tw-in" aria-label={`Role for ${u.email}`} value={u.role} onChange={(e) => void setRole(u.id, e.target.value)}><option value="viewer">viewer</option><option value="agent">agent</option><option value="admin">admin</option></select></td><td className="tw-sub">{u.lastLogin ? when(u.lastLogin) : "never"}</td></tr>)}
                {!users.length && <tr><td colSpan={4} className="tw-sub">Nobody has signed in yet.</td></tr>}
            </tbody></table>
            <h3>Connect with one click</h3>
            <p className="tw-sub">Uses OAuth, so nobody pastes tokens. Needs the app credentials in the server environment (see docs/DEPLOY.md); otherwise the buttons explain what is missing.</p>
            <div className="tw-row"><button className="tw-btn" onClick={() => void install("slack")}>Add to Slack</button><button className="tw-btn" onClick={() => void install("pipedrive")}>Connect Pipedrive (OAuth)</button></div>
            <h3>Audit log</h3>
            <table className="tw-table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Target</th><th>Result</th></tr></thead><tbody>
                {audit.map((a) => <>
                    <tr key={a.id} onClick={() => setOpen(open === a.id ? null : a.id)} style={{ cursor: a.detail ? "pointer" : undefined }}><td>{when(a.at)}</td><td>{a.actor}</td><td>{a.action}</td><td className="tw-sub">{a.target ?? ""}</td><td><Chip kind={a.status && a.status >= 400 ? "err" : "ok"}>{a.status ?? "ok"}</Chip></td></tr>
                    {open === a.id && a.detail && <tr key={a.id + "d"}><td colSpan={5}><pre className="tw-pre">{JSON.stringify(a.detail, null, 2)}</pre></td></tr>}
                </>)}
            </tbody></table>
        </div>
    )
}
