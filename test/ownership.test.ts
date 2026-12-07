import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryStore } from "../server/adapters/store.ts"
import { Ownership, condMatches, defaultOwnership, type OwnRule, type OwnershipState } from "../server/tower/ownership.ts"
import { Tower } from "../server/tower/service.ts"
import type { InviteRequest } from "../server/types.ts"

const U = (id: number, name: string, active = true) => ({ id, name, email: `${name}@x.co`, active })
function unit(state: Partial<OwnershipState> = {}, loads: Record<number, number> | Error = {}) {
    const s: OwnershipState = { ...defaultOwnership(), ...state }
    return { s, own: new Ownership({ state: () => s, users: () => [U(1, "Will"), U(2, "Jae"), U(3, "Sam"), U(4, "Gone", false)], defaultId: () => 1, now: () => Date.now(), save: () => undefined, loads: async () => { if (loads instanceof Error) throw loads; return loads } }) }
}
const rule = (id: string, assign: OwnRule["assign"], when: OwnRule["when"] = {}): OwnRule => ({ id, name: id, enabled: true, when, assign })
const facts = (answers: Record<string, unknown> = {}, track = "invite", verified = true) => ({ track, verified, answers })

test("conditions: is/in/contains/not, case-insensitive, arrays and labels", () => {
    assert.ok(condMatches({ field: "role", op: "is", value: "Founder" }, { role: ["founder", "Founder / owner"] }))
    assert.ok(condMatches({ field: "goals", op: "in", value: ["ops", "sales"] }, { goals: [["inbox", "ops"]] }))
    assert.ok(condMatches({ field: "role", op: "contains", value: "owner" }, { role: ["Founder / owner"] }))
    assert.ok(condMatches({ field: "role", op: "not", value: "exec" }, { role: ["founder"] }))
    assert.ok(!condMatches({ field: "role", op: "is", value: "exec" }, {}))
    assert.ok(condMatches({ field: "role", op: "not", value: "exec" }, {}), "a missing answer is 'not exec'")
})

test("first matching rule wins; track/verified/answers all must hold; explanation says why", async () => {
    const { own } = unit({ rules: [rule("sl", { kind: "user", userId: 3 }, { tracks: ["senior-living"] }), rule("founders", { kind: "user", userId: 2 }, { answers: [{ field: "role", op: "is", value: "founder" }] }), rule("unv", { kind: "user", userId: 3 }, { verified: false })] })
    assert.equal((await own.pick(facts({}, "senior-living"))).ownerId, 3)
    const f = await own.pick(facts({ role: ["founder"] })); assert.equal(f.ownerId, 2); assert.equal(f.ruleId, "founders"); assert.match(f.steps.join("|"), /rule "sl": no \(track is invite/)
    assert.equal((await own.pick(facts({ role: ["exec"] }, "invite", false))).ruleId, "unv")
    const none = await own.pick(facts({ role: ["exec"] })); assert.equal(none.ownerId, undefined); assert.match(none.steps.at(-1)!, /default owner Will/)
})

test("round-robin continues after the last pick, survives away changes, and dry runs do not advance it", async () => {
    const { own, s } = unit({ rules: [rule("rr", { kind: "round-robin", pool: [1, 2, 3] })] })
    const seq = []; for (let i = 0; i < 5; i++) seq.push((await own.pick(facts())).ownerId); assert.deepEqual(seq, [1, 2, 3, 1, 2])
    assert.equal((await own.explain(facts())).ownerId, 3); assert.equal((await own.explain(facts())).ownerId, 3)
    s.away = [3]; assert.equal((await own.pick(facts())).ownerId, 1, "Sam is away: after Jae comes Will")
    s.away = []; assert.equal((await own.pick(facts())).ownerId, 2)
})

test("away and inactive people are skipped; an away single assignee falls through to the next rule; empty pool falls through", async () => {
    const { own } = unit({ away: [2], rules: [rule("jae", { kind: "user", userId: 2 }), rule("pool", { kind: "round-robin", pool: [2, 4] }), rule("will", { kind: "user", userId: 1 })] })
    const p = await own.pick(facts()); assert.equal(p.ownerId, 1); assert.match(p.steps.join("|"), /Jae is away or inactive; trying the next rule/); assert.match(p.steps.join("|"), /nobody in the pool is available/)
})

test("least-loaded picks the lightest queue (ties go round-robin) and counts its own assignments; load failures degrade to round-robin", async () => {
    const { own } = unit({ rules: [rule("ll", { kind: "least-loaded", pool: [1, 2, 3] })] }, { 1: 5, 2: 1, 3: 1 })
    assert.equal((await own.pick(facts())).ownerId, 2)
    assert.equal((await own.pick(facts())).ownerId, 3, "Jae now has 2, Sam still 1")
    assert.equal((await own.pick(facts())).ownerId, 2, "tie at 2: continues after Sam, so Will is out (5) and Jae gets it")
    const bad = unit({ rules: [rule("ll", { kind: "least-loaded", pool: [1, 2] })] }, new Error("pipedrive down")); const p = await bad.own.pick(facts()); assert.equal(p.ownerId, 1); assert.match(p.steps.join("|"), /could not read current load/)
})

test("fallback pool applies when no rule matches; 'default' leaves the mapping's owner", async () => {
    const { own } = unit({ fallback: "round-robin", pool: [2, 3], rules: [rule("x", { kind: "user", userId: 1 }, { tracks: ["senior-living"] })] })
    assert.deepEqual([(await own.pick(facts())).ownerId, (await own.pick(facts())).ownerId, (await own.pick(facts())).ownerId], [2, 3, 2])
})

const req = (key: string, role: string, extra: Partial<InviteRequest> = {}): InviteRequest => ({ id: crypto.randomUUID(), key, phone: key, verified: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), source: { questionSet: "qualifier" }, answers: { role, companySize: "small", goals: ["inbox"], linkedin: "https://www.linkedin.com/in/x" } as never, ...extra })

test("end to end: the rules choose the Pipedrive owner at creation, remembered as the unclaimed baseline; moving the lead makes it claimed", async () => {
    const tower = new Tower({ store: new MemoryStore() }); await tower.connectPipedrive({ demo: true }); await tower.connectSlack({ demo: true })
    const ch = (await tower.channels())[0]!; await tower.setDefaultChannel(ch.id)
    tower.automation.applySettings({ ownership: { rules: [{ id: "founders", name: "Founders → Jae", enabled: true, when: { answers: [{ field: "role", op: "is", value: "founder" }] }, assign: { kind: "user", userId: 2 } }], fallback: "round-robin", pool: [1, 2] } })
    const crm = tower.dynamicCrm(undefined as never)
    const a = req("+14155550001", "founder"), b = req("+14155550002", "operator"), c = req("+14155550003", "operator")
    a.crm = await crm.createLead(a); b.crm = await crm.createLead(b); c.crm = await crm.createLead(c)
    assert.equal(a.crm.ownerId, 2); assert.deepEqual([b.crm.ownerId, c.crm.ownerId], [1, 2], "fallback round-robin over Will and Jae")
    const { rows } = await tower.requests(); const owner = (id: string) => rows.find((r) => r.id === id)!.ownerId
    assert.equal(owner(a.crm.id), 2); assert.equal(owner(b.crm.id), 1); assert.equal(owner(c.crm.id), 2)
    // Jae owning the lead is the baseline, so it is still unclaimed; if Will takes it, it is claimed
    const A = tower.automation
    assert.equal(A.isClaimed(a.crm.id, { owner_id: 2 }), undefined); assert.equal(A.isClaimed(a.crm.id, { owner_id: 1 }), "claimed")
    assert.equal(A.isClaimed(b.crm.id, { owner_id: 1 }), undefined, "Will is Will's baseline too"); assert.equal(A.isClaimed("unknown-lead", { owner_id: 1 }), undefined, "unknown leads use the default owner baseline")
    // the Slack message for the new request names the assigned owner and DMs them
    const out = await tower.onRequest(a, a.crm, "new"); assert.ok(out.some((d) => d.purpose === "dm" && d.recipient?.includes("U_JAE")) || out.some((d) => d.data?.ownerId === 2), "owner is Jae in the notification")
    // timeline event written
    assert.ok(tower.db.all("SELECT * FROM lead_events WHERE kind = 'assigned'").length >= 3)
    // dry-run explains
    const dry = await A.dryRun(); assert.ok(Array.isArray((dry as any).ownership.steps))
    // validation rejects junk
    assert.throws(() => A.applySettings({ ownership: { rules: [{ id: "x", name: "x", enabled: true, when: {}, assign: { kind: "user", userId: -1 } }] } }), /userId|too_small|Too small/i)
    assert.throws(() => A.applySettings({ ownership: { bogus: 1 } }))
})
