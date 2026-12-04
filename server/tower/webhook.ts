/* Pipedrive webhook v2 payload parser (docs: guide-for-webhooks-v2, "Webhook format" + "meta block"). Pure: no route is
   wired yet; the receiver design is in the invite-webhooks-to-slack skill. Validates the envelope and returns a typed
   event, with meta.id as the dedupe key (retries reuse it; `attempt` counts deliveries). */
export const META_REQUIRED = ["action", "entity", "id", "timestamp", "version", "webhook_id", "company_id", "user_id", "attempt"] as const
export type WebhookEvent = {
    dedupeKey: string; action: string; entity: string; entityId: string | number | null; attempt: number; version: string; timestamp: string
    data: Record<string, any> | null; previous: Record<string, any> | null; changedFields: string[]; isBulkEdit: boolean
}
export class WebhookError extends Error { constructor(public problems: string[]) { super("invalid Pipedrive webhook: " + problems.join("; ")) } }

export function parseWebhookEvent(payload: unknown): WebhookEvent {
    const p = payload as any, problems: string[] = []
    if (!p || typeof p !== "object") throw new WebhookError(["body is not an object"])
    const m = p.meta
    if (!m || typeof m !== "object") throw new WebhookError(["meta block missing"])
    for (const k of META_REQUIRED) if (m[k] === undefined || m[k] === null || m[k] === "") problems.push(`meta.${k} missing`)
    if (m.version !== undefined && !/^2\./.test(String(m.version))) problems.push(`meta.version ${m.version} is not 2.x (this parser is v2 only)`)
    if (m.attempt !== undefined && !Number.isInteger(Number(m.attempt))) problems.push("meta.attempt is not an integer")
    if (m.action && !["create", "change", "delete"].includes(m.action)) problems.push(`meta.action "${m.action}" is not create/change/delete`)
    if (!("data" in p)) problems.push("data missing")
    if (problems.length) throw new WebhookError(problems)
    const data = p.data && typeof p.data === "object" ? p.data : null, previous = p.previous && typeof p.previous === "object" ? p.previous : null
    return {
        dedupeKey: String(m.id), action: m.action, entity: m.entity, entityId: m.entity_id ?? data?.id ?? null, attempt: Number(m.attempt), version: String(m.version), timestamp: String(m.timestamp),
        data, previous, changedFields: previous ? Object.keys(previous) : [], isBulkEdit: !!m.is_bulk_edit,
    }
}
