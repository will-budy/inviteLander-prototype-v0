import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryStore } from "../server/adapters/store.ts"
import { Tower } from "../server/tower/service.ts"
import { parseWebhookEvent, WebhookError } from "../server/tower/webhook.ts"
import { ValidationService } from "../server/validation/service.ts"
import { GOLDEN, fences, lenientJson } from "../server/validation/golden.ts"

/* Golden examples: payloads printed in the Pipedrive/Slack docs, replayed against our code. See server/validation/golden.ts. */
const t = new Tower({ store: new MemoryStore() })
const run = await new ValidationService(t, undefined, undefined, 0).run({ tier: "offline", stages: [0, 1, 2, 3, 4, 6] })
for (const g of GOLDEN) test(`golden: ${g.title}`, async () => { await g.run({ records: t.recorder.records.filter((r) => r.runId === run.id) }) })

test("lenient parser reads the docs' placeholder-style examples", () => {
    assert.deepEqual(lenientJson('{"a": <unique_id>, "b": ( the object data ), "c": 1, // note\n}'), { a: "x", b: {}, c: 1 })
    assert.equal(lenientJson("not json"), undefined)
    assert.ok(fences(new URL("../docs/slack/_sources/pages/reference__methods__chat.postMessage.md", import.meta.url)).length >= 2)
})
test("webhook parser rejects malformed events", () => {
    const meta = { action: "create", entity: "lead", id: "i", timestamp: "t", version: "2.0", webhook_id: "w", company_id: "c", user_id: "u", attempt: 1 }
    assert.equal(parseWebhookEvent({ meta, data: { id: 5 }, previous: null }).entityId, 5)
    assert.throws(() => parseWebhookEvent({ meta: { ...meta, action: "merge" }, data: {} }), WebhookError)
    assert.throws(() => parseWebhookEvent({ data: {} }), /meta block missing/)
    assert.deepEqual(parseWebhookEvent({ meta: { ...meta, action: "change" }, data: { id: 1 }, previous: { title: "old" } }).changedFields, ["title"])
})
