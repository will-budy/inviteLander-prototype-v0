---
name: pipedrive-routing-and-users
description: Pipedrive ownership and routing primitives - Users, UserSettings, PermissionSets, Roles, Pipelines/Stages, visibility, and how a created Lead/Person/Deal gets an owner. Use when assigning leads to people or debugging who can see what.
---
# Routing and users

From the index + reference pages (Users, UserSettings, PermissionSets, Pipelines, Stages, Roles).

## Ownership
- Creator is default owner: `owner_id` omitted => the **API token's user** owns the lead/person. A shared integration user therefore owns everything unless you pass `owner_id`. Create a dedicated integration user (e.g. "Invite Bot") and route explicitly.
- Set `owner_id` (integer user id) on `POST /api/v1/leads` and `POST /api/v2/persons` to assign. Find ids with `GET /api/v1/users` (20 tokens, `users:read`) or `GET /api/v1/users/find?term=` (40 tokens). `GET /api/v1/users/me` (2 tokens) identifies the token's own user - use it as the first health check at startup.
- `visible_to` controls visibility; allowed values differ per endpoint, so read the endpoint's `visible_to` description in `endpoints.json` (it is a string with no enum in the schema) instead of guessing.

## Routing patterns (all application-side; Pipedrive has no routing rules in the API)
- Static: env `PIPEDRIVE_OWNER_ID` for all invites.
- By track: map `senior-living` -> one owner, `invite` -> another (see `invite-routing-dedupe`).
- Round robin: keep a counter in our Store; list active users once and cache (`active_flag`).
- Pipeline routing applies to Deals only: Leads have no pipeline/stage until converted. `GET /api/v2/pipelines` (5 tokens), `GET /api/v2/stages?pipeline_id=` give ids; `POST /api/v2/leads/{id}/convert/deal` takes the target pipeline/stage.

## UserSettings, PermissionSets, Roles
- `GET /api/v1/userSettings` (2 tokens, base scope) returns the token user's settings, including **`person_duplicate_condition`** - how Pipedrive itself treats duplicate persons. Read it before relying on API-side dedupe.
- `GET /api/v1/permissionSets` and `/{id}/assignments` need **admin** scope. Use them for audits (who can see/export), not at request time.
- Roles API (`/api/v1/roles...`) is admin-only; visibility of pipelines per role is `PUT /roles/{id}/pipelines`.

## Gotchas
- A token's burst limit is per token, and the daily budget is per company: other integrations spend the same tokens.
- Deactivating the user who owns the API token breaks the integration; prefer a dedicated user.
