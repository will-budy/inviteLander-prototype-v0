---
name: pipedrive-oauth
description: Pipedrive OAuth 2.0 for Marketplace apps - authorize URL, code exchange, token refresh, scopes, api_domain - and when an API token is enough instead. Use when deciding auth or building a multi-account app.
---
# OAuth 2.0 vs API token

- **Use an API token** for a single-company internal integration like this repo (one user, header `x-api-token`). **Use OAuth** only for a Marketplace/multi-customer app. OAuth burst limits are 4x API-token limits.
- Flow (guide `marketplace-oauth-authorization`): (1) send user to `https://oauth.pipedrive.com/oauth/authorize?client_id&redirect_uri&state`; (2) user approves; Pipedrive redirects with `code` (valid **5 minutes**); (3) `POST https://oauth.pipedrive.com/oauth/token` with `grant_type=authorization_code`, `code`, `redirect_uri`, authenticated by **HTTP Basic** `client_id:client_secret`; (4) response has `access_token`, `refresh_token`, `expires_in`, `scope`, `api_domain`; (5) call `{api_domain}/api/v1|v2/...` with `Authorization: Bearer <access_token>`; (6) refresh with `grant_type=refresh_token` at the same endpoint. A refresh token expires after **60 days unused** (each use resets it).
- Endpoints in the index: `GET /api/v1/oauth/authorize`, `POST /api/v1/oauth/token` (token cost 0). Always use the `state` param and verify it.
- Scopes appear per endpoint in `endpoints.json`; request the minimum (`contacts:full`, `leads:full`, `deals:full` for our flow). Users must re-consent if scopes change.
- Store tokens encrypted, serialise refreshes (one in flight) and persist the rotated refresh token atomically.
- Migrating token -> OAuth changes only the adapter's auth header and base URL (`api_domain`); request shapes are unchanged.
