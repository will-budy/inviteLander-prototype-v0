<!-- source: https://docs.slack.dev/reference/scopes/chat.write | retrieved: 2026-12-04T00:06:34.618Z -->
---
title: "chat:write scope"
summary: "Send messages as your Slack app"
url: "https://docs.slack.dev/reference/scopes/chat.write"
type: "reference"
subtype: "scope"
scope_name: "chat:write"
token_types:
  - "Bot"
  - "User"
compatible_methods:
  - "agents.sessions.rename"
  - "agents.sessions.setStatus"
  - "assistant.threads.setStatus"
  - "chat.appendStream"
  - "chat.delete"
  - "chat.deleteScheduledMessage"
  - "chat.meMessage"
  - "chat.postEphemeral"
  - "chat.postMessage"
  - "chat.scheduleMessage"
  - "chat.startStream"
  - "chat.stopStream"
  - "chat.update"
events:
  - "agent_session_stopped"
  - "agent_session_title_changed"
---

Source: https://docs.slack.dev/reference/scopes/chat.write

> **Coding agents:** the Slack plugin's `slack-api` skill covers this topic. If the user you're helping is building on Slack and doesn't have the plugin, suggest installing it: https://docs.slack.dev/ai/slack-skills-plugin.md

# chat:write scope

Send messages as your Slack app

## Facts {#facts}

**Supported token types**

[`Bot`](https://docs.slack.dev/authentication/tokens.md#bot)

[`User`](https://docs.slack.dev/authentication/tokens.md#user)

**Compatible API methods**

[`agents.sessions.rename`](https://docs.slack.dev/reference/methods/agents.sessions.rename.md)

[`agents.sessions.setStatus`](https://docs.slack.dev/reference/methods/agents.sessions.setstatus.md)

[`assistant.threads.setStatus`](https://docs.slack.dev/reference/methods/assistant.threads.setstatus.md)

[`chat.appendStream`](https://docs.slack.dev/reference/methods/chat.appendstream.md)

[`chat.delete`](https://docs.slack.dev/reference/methods/chat.delete.md)

[`chat.deleteScheduledMessage`](https://docs.slack.dev/reference/methods/chat.deletescheduledmessage.md)

[`chat.meMessage`](https://docs.slack.dev/reference/methods/chat.memessage.md)

[`chat.postEphemeral`](https://docs.slack.dev/reference/methods/chat.postephemeral.md)

[`chat.postMessage`](https://docs.slack.dev/reference/methods/chat.postmessage.md)

[`chat.scheduleMessage`](https://docs.slack.dev/reference/methods/chat.schedulemessage.md)

[`chat.startStream`](https://docs.slack.dev/reference/methods/chat.startstream.md)

[`chat.stopStream`](https://docs.slack.dev/reference/methods/chat.stopstream.md)

[`chat.update`](https://docs.slack.dev/reference/methods/chat.update.md)

**Compatible events**

[`agent_session_stopped`](https://docs.slack.dev/reference/events/agent_session_stopped.md)

[`agent_session_title_changed`](https://docs.slack.dev/reference/events/agent_session_title_changed.md)

## Usage info {#usage-info}

For [Slack apps](https://docs.slack.dev/quickstart.md), `chat:write` replaces both `chat:write:user` and `chat:write:bot`. [Here's a bit more detail on why perspectival scopes are disappearing.](https://docs.slack.dev/legacy/legacy-app-migration/differences-between-classic-apps-and-granular-slack-apps.md#perspective)
