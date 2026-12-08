import { fakeCrm, fakeNotifier, fakeSms, Outbox } from "./adapters/fake.ts"
import { pipedriveCrm } from "./adapters/pipedrive.ts"
import { slackWebhook } from "./adapters/slack.ts"
import { Db } from "./db/db.ts"
import { SqliteStore } from "./db/store.ts"
import { loadKey } from "./secrets.ts"
import { twilioVerifier } from "./adapters/twilio.ts"
import type { Deps } from "./app.ts"
import { Tower } from "./tower/service.ts"
import { JobQueue } from "./outbox.ts"
import { Runtime } from "./worker.ts"
import { Health } from "./health.ts"
import { logger } from "./log.ts"
import { readiness } from "./readiness.ts"
import { trustProxyFrom } from "./clientip.ts"
import { existsSync } from "node:fs"
import { authFromEnv } from "./auth.ts"
import { captchaFromEnv } from "./captcha.ts"
import { fakeMessenger, twilioMessenger, type Messenger } from "./messenger.ts"

type Env = Record<string, string | undefined>

const need = (env: Env, provider: string, keys: string[]) => {
    const missing = keys.filter((k) => !env[k])
    if (missing.length) throw new Error(`${provider} is enabled but these env vars are missing: ${missing.join(", ")}. Set them in .env, or switch that provider back to fake.`)
}

/** Builds the API's dependencies from env. A real provider with missing credentials is a startup error, never a silent fake. */
export function loadDeps(env: Env): { deps: Deps; port: number } {
    const production = env.NODE_ENV === "production"
    const sms = env.SMS_PROVIDER ?? "fake"
    const crm = env.CRM_PROVIDER ?? "fake"
    const notify = env.NOTIFY_PROVIDER ?? "fake"
    for (const [name, v, real] of [["SMS_PROVIDER", sms, "twilio"], ["CRM_PROVIDER", crm, "pipedrive"], ["NOTIFY_PROVIDER", notify, "slack"]] as const)
        if (v !== "fake" && v !== real) throw new Error(`${name} must be "fake" or "${real}", got "${v}"`)

    if (production && !env.SESSION_SECRET) throw new Error("SESSION_SECRET is required when NODE_ENV=production")
    const secret = env.SESSION_SECRET || crypto.randomUUID() + crypto.randomUUID() // dev: tokens reset on restart

    const outbox = new Outbox()
    const anyFake = sms === "fake" || crm === "fake" || notify === "fake"

    let smsImpl = fakeSms(outbox)
    if (sms === "twilio") {
        need(env, "Twilio", ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"])
        smsImpl = twilioVerifier({ accountSid: env.TWILIO_ACCOUNT_SID!, authToken: env.TWILIO_AUTH_TOKEN!, serviceSid: env.TWILIO_VERIFY_SERVICE_SID! })
    }
    let crmImpl = fakeCrm(outbox)
    if (crm === "pipedrive") {
        need(env, "Pipedrive", ["PIPEDRIVE_API_TOKEN", "PIPEDRIVE_COMPANY_DOMAIN"])
        crmImpl = pipedriveCrm({ apiToken: env.PIPEDRIVE_API_TOKEN!, companyDomain: env.PIPEDRIVE_COMPANY_DOMAIN! })
    }
    let notifier = fakeNotifier(outbox)
    if (notify === "slack") {
        need(env, "Slack", ["SLACK_WEBHOOK_URL"])
        notifier = slackWebhook(env.SLACK_WEBHOOK_URL!)
    }

    // Local control tower (Pipedrive table + Slack manager). Off in production unless TOWER=on; TOWER=off disables it anywhere.
    const db = new Db(env.DB_FILE ?? ".data/app.db")
    const store = new SqliteStore(db, env.DATA_FILE ?? ".data/requests.json")   // an old requests.json is imported once
    const towerOn = env.TOWER ? env.TOWER === "on" : !production
    const queue = new JobQueue(db)
    const pdApp = env.PIPEDRIVE_CLIENT_ID && env.PIPEDRIVE_CLIENT_SECRET && env.PIPEDRIVE_REDIRECT_URI ? { clientId: env.PIPEDRIVE_CLIENT_ID, clientSecret: env.PIPEDRIVE_CLIENT_SECRET, redirectUri: env.PIPEDRIVE_REDIRECT_URI } : undefined
    const slackApp = env.SLACK_CLIENT_ID && env.SLACK_CLIENT_SECRET && env.SLACK_INSTALL_REDIRECT_URI ? { clientId: env.SLACK_CLIENT_ID, clientSecret: env.SLACK_CLIENT_SECRET, redirectUri: env.SLACK_INSTALL_REDIRECT_URI } : undefined
    // Outbound texts (invite sent / request received). off by default in production; fake in development so the flow is visible.
    const mp = env.MESSENGER ?? (production ? "off" : "fake"); let messenger: Messenger | undefined
    if (mp === "twilio") { need(env, "Twilio messaging", ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "PUBLIC_URL"]); messenger = twilioMessenger({ accountSid: env.TWILIO_ACCOUNT_SID!, authToken: env.TWILIO_AUTH_TOKEN!, from: env.TWILIO_FROM, messagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID }) }
    else if (mp === "fake") { if (production) throw new Error("MESSENGER=fake is not allowed in production"); messenger = fakeMessenger() }
    else if (mp !== "off") throw new Error(`MESSENGER must be off, fake or twilio, got "${mp}"`)
    const tower = towerOn ? new Tower({ store, db, queue, legacyFile: env.TOWER_FILE ?? ".data/tower.json", key: loadKey(env), pdApp, slackSigningSecret: env.SLACK_SIGNING_SECRET, messenger, publicUrl: env.PUBLIC_URL }) : undefined
    const auth = tower ? authFromEnv(env, db, () => tower.configSnapshot()) : undefined
    if (tower) crmImpl = tower.dynamicCrm(crmImpl)
    const runtime = new Runtime({ db, store, crm: crmImpl, notifier, tower, log: (m, e) => logger.error(m, e) })
    if (tower) new Health(tower, db)
    if (tower) void tower.restore().then(() => runtime.start())
    else runtime.start()

    const devRoutes = env.ENABLE_DEV_ROUTES ? env.ENABLE_DEV_ROUTES !== "0" : !production
    return {
        port: Number(env.PORT ?? 8873),
        deps: {
            trustProxy: trustProxyFrom(env.TRUST_PROXY), readiness: () => readiness(env, tower),
            staticDir: env.STATIC_DIR === "off" ? undefined : env.STATIC_DIR ?? (production && existsSync("dist/index.html") ? "dist" : undefined),
            sms: smsImpl, crm: crmImpl, notifier, tower,
            store, runtime, auth, captcha: captchaFromEnv(env), messagingAuthToken: env.TWILIO_AUTH_TOKEN, oauth: { slack: slackApp, pipedrive: pdApp },
            secret,
            allowedOrigins: (env.ALLOWED_ORIGINS ?? "http://localhost:5273").split(",").map((s) => s.trim()).filter(Boolean),
            modes: { sms: sms === "fake" ? "fake" : "live", crm: crm === "fake" ? "fake" : "live", notify: notify === "fake" ? "fake" : "live" },
            outbox: anyFake ? outbox : undefined,
            devRoutes,
        },
    }
}
