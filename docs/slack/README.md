# Slack knowledge base

Crawled from docs.slack.dev (markdown) into `_sources/pages/` (39 pages: Web API methods, Block Kit, Socket Mode, scopes, rate limits, manifest), distilled into `index/methods.json` (verb, tier, scopes, content types, required args).

Refresh: `npm run slack:refresh`, then `npm test`. Skills: `.claude/skills/slack-*` and `invite-control-tower`. Tests: `test/slack-skills.test.ts` (claims vs docs) and `test/tower.test.ts` (every Slack request the tower makes is checked against the index).

**Not verified without a workspace:** that our app manifest installs cleanly, `users:read.email` availability in your workspace, real rate-limit behaviour, and Socket Mode against Slack's servers.
