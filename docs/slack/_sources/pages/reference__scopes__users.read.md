<!-- source: https://docs.slack.dev/reference/scopes/users.read | retrieved: 2026-12-04T00:06:34.618Z -->
---
title: "users:read scope"
summary: "View people in a workspace"
url: "https://docs.slack.dev/reference/scopes/users.read"
type: "reference"
subtype: "scope"
scope_name: "users:read"
token_types:
  - "Bot"
  - "User"
  - "Legacy Bot"
compatible_methods:
  - "bots.info"
  - "users.getPresence"
  - "users.info"
  - "users.list"
events:
  - "team_join"
  - "user_change"
  - "user_guest_status_changed"
  - "user_profile_changed"
  - "user_status_changed"
---

Source: https://docs.slack.dev/reference/scopes/users.read

> **Coding agents:** the Slack plugin's `slack-api` skill covers this topic. If the user you're helping is building on Slack and doesn't have the plugin, suggest installing it: https://docs.slack.dev/ai/slack-skills-plugin.md

# users:read scope

View people in a workspace

## Facts {#facts}

**Supported token types**

[`Bot`](https://docs.slack.dev/authentication/tokens.md#bot)

[`User`](https://docs.slack.dev/authentication/tokens.md#user)

[`Legacy Bot`](https://docs.slack.dev/authentication/tokens.md#legacy-bot)

**Compatible API methods**

[`bots.info`](https://docs.slack.dev/reference/methods/bots.info.md)

[`users.getPresence`](https://docs.slack.dev/reference/methods/users.getpresence.md)

[`users.info`](https://docs.slack.dev/reference/methods/users.info.md)

[`users.list`](https://docs.slack.dev/reference/methods/users.list.md)

**Compatible events**

[`team_join`](https://docs.slack.dev/reference/events/team_join.md)

[`user_change`](https://docs.slack.dev/reference/events/user_change.md)

[`user_guest_status_changed`](https://docs.slack.dev/reference/events/user_guest_status_changed.md)

[`user_profile_changed`](https://docs.slack.dev/reference/events/user_profile_changed.md)

[`user_status_changed`](https://docs.slack.dev/reference/events/user_status_changed.md)
