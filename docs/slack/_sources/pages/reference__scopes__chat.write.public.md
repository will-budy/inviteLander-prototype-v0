<!-- source: https://docs.slack.dev/reference/scopes/chat.write.public | retrieved: 2026-12-04T00:06:34.618Z -->
---
title: "chat:write.public scope"
summary: "Send messages to channels your Slack app isn't a member of"
url: "https://docs.slack.dev/reference/scopes/chat.write.public"
type: "reference"
subtype: "scope"
scope_name: "chat:write.public"
token_types:
  - "Bot"
  - "Legacy Bot"
---

Source: https://docs.slack.dev/reference/scopes/chat.write.public

> **Coding agents:** the Slack plugin's `slack-api` skill covers this topic. If the user you're helping is building on Slack and doesn't have the plugin, suggest installing it: https://docs.slack.dev/ai/slack-skills-plugin.md

# chat:write.public scope

Send messages to channels your Slack app isn't a member of

## Facts {#facts}

**Supported token types**

[`Bot`](https://docs.slack.dev/authentication/tokens.md#bot)

[`Legacy Bot`](https://docs.slack.dev/authentication/tokens.md#legacy-bot)

## Usage info {#usage-info}

This scope is only available to [Slack apps](https://docs.slack.dev/quickstart.md). Check the [`chat.postMessage`](https://docs.slack.dev/reference/methods/chat.postmessage.md#channel_membership) documentation for more information on how to use this scope.

To use this scope, your app must also request [`chat:write`](https://docs.slack.dev/reference/scopes/chat.write.md).
