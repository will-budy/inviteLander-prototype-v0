/* Plain-language cause and fix for the error codes people actually hit. Slack codes follow docs/slack (error tables),
   Pipedrive uses HTTP status, Twilio uses its numeric error codes. Unknown codes get a generic, honest answer. */
export type Explained = { title: string; cause: string; fix: string; retry: "automatic" | "after-fix" | "no" }
const T: Record<string, Explained> = {
    invalid_auth: { title: "Slack rejected the token", cause: "The bot token is wrong, revoked, or from another workspace.", fix: "Reconnect Slack (Add to Slack) and then retry.", retry: "after-fix" },
    token_revoked: { title: "Slack token was revoked", cause: "Someone uninstalled the app or rotated its token.", fix: "Reinstall the Slack app and reconnect.", retry: "after-fix" },
    account_inactive: { title: "Slack account is inactive", cause: "The installing user or workspace was deactivated.", fix: "Reinstall the app from an active admin account.", retry: "after-fix" },
    missing_scope: { title: "Slack app is missing a permission", cause: "The call needs a scope the app was not granted.", fix: "Add the scope under OAuth & Permissions, reinstall the app, then retry.", retry: "after-fix" },
    not_in_channel: { title: "The bot is not in that channel", cause: "Slack only lets a bot post where it is a member (private channels need an invite).", fix: "Invite the bot to the channel (/invite @Budy), then retry.", retry: "after-fix" },
    channel_not_found: { title: "That channel no longer exists", cause: "It was renamed, deleted, or is private and invisible to the bot.", fix: "Pick the channel again in Slack alerts, then retry.", retry: "after-fix" },
    method_not_supported_for_channel_type: { title: "The bot cannot join a private channel by itself", cause: "Slack only lets a person invite a bot into a private channel.", fix: "In Slack, open the channel and run /invite @Budy, then retry.", retry: "after-fix" },
    is_archived: { title: "The channel is archived", cause: "Nothing can be posted to an archived channel.", fix: "Unarchive it or choose another channel.", retry: "after-fix" },
    ratelimited: { title: "Slack asked us to slow down", cause: "Too many messages in a short time.", fix: "Nothing to do; it retries on its own after the wait Slack asked for.", retry: "automatic" },
    internal_error: { title: "Slack had a hiccup", cause: "A temporary error on Slack's side.", fix: "Nothing to do; it retries automatically.", retry: "automatic" },
    service_unavailable: { title: "Slack is unavailable", cause: "Slack is down or overloaded.", fix: "Nothing to do; it retries automatically. Check status.slack.com if it persists.", retry: "automatic" },
    message_not_found: { title: "The Slack message is gone", cause: "It was deleted in Slack.", fix: "Nothing to do.", retry: "no" },
    users_not_found: { title: "No Slack user with that email", cause: "The person's Slack email differs from their Pipedrive email.", fix: "Set a manual match in Automation → People.", retry: "after-fix" },
    "pipedrive 401": { title: "Pipedrive rejected the credentials", cause: "The API token is wrong or revoked, or the OAuth grant expired.", fix: "Reconnect Pipedrive, then retry.", retry: "after-fix" },
    "pipedrive 403": { title: "Pipedrive says this user cannot do that", cause: "The connected user lacks permission (or the lead is not visible to them).", fix: "Connect with a user that has access, or adjust their permission set.", retry: "after-fix" },
    "pipedrive 404": { title: "Pipedrive cannot find it", cause: "The lead or person was deleted or merged.", fix: "Nothing to do; refresh the list.", retry: "no" },
    "pipedrive 429": { title: "Pipedrive rate limit", cause: "The daily or burst API budget was used up.", fix: "It retries on its own; reduce polling frequency if this repeats.", retry: "automatic" },
    "rate limited": { title: "Pipedrive rate limit", cause: "The daily or burst API budget was used up.", fix: "It retries on its own; reduce polling frequency if this repeats.", retry: "automatic" },
    "21211": { title: "That phone number is not valid", cause: "Twilio could not text this number.", fix: "Check the number on the request; no retry will help.", retry: "no" },
    "21608": { title: "Twilio trial account limit", cause: "Trial accounts can only text verified numbers.", fix: "Upgrade the Twilio account or verify the number.", retry: "after-fix" },
    "21610": { title: "The person opted out", cause: "They replied STOP to our number.", fix: "Do not text them; contact another way.", retry: "no" },
    "30003": { title: "Phone unreachable", cause: "The handset was off or out of coverage.", fix: "Try again later or use another channel.", retry: "no" },
    "30007": { title: "Carrier filtered the message", cause: "The carrier blocked it as spam.", fix: "Review the message text and sender registration (10DLC / toll-free).", retry: "no" },
}
export function explainError(raw: string | undefined | null): Explained | undefined {
    if (!raw) return undefined
    const s = String(raw).trim(), k = s.toLowerCase()
    if (T[s] ?? T[k]) return T[s] ?? T[k]
    const code = /code (\d{5})/i.exec(s)?.[1] ?? /\b(2\d{4}|3\d{4})\b/.exec(s)?.[1]; if (code && T[code]) return T[code]
    const http = /pipedrive (\d{3})/i.exec(s)?.[1]; if (http) return T[`pipedrive ${http}`] ?? (Number(http) >= 500 ? { title: "Pipedrive had a hiccup", cause: `Pipedrive answered ${http}.`, fix: "It retries automatically.", retry: "automatic" } : undefined)
    const slack = Object.keys(T).find((c) => /^[a-z_]+$/.test(c) && k.includes(c)); if (slack) return T[slack]
    if (/fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|network|socket hang up/i.test(s)) return { title: "Network problem", cause: "The server could not reach the service.", fix: "It retries automatically; check the server's internet access if it persists.", retry: "automatic" }
    return { title: "Unrecognized error", cause: s.slice(0, 160), fix: "Retry once; if it fails again, copy this message to whoever maintains the integration.", retry: "after-fix" }
}
