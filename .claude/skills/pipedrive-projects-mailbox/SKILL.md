---
name: pipedrive-projects-mailbox
description: Pipedrive Projects and Mailbox APIs - what they cover, scopes, v1/v2 status, and which parts matter for onboarding/follow-up after an invite is accepted. Use when extending past lead capture.
---
# Projects and Mailbox (adjacent, not used by the invite lander yet)

## Projects
- v2 (preferred): `POST/GET/PATCH/DELETE /api/v2/projects[/{id}]`, `/archived`, `/search`, `/{id}/archive`, `/{id}/changelog`, `/{id}/permittedUsers`. `POST` requires `title`. Scopes `projects:read|full`; v2 costs 1-10 tokens vs 2-20 on v1.
- v1 only: tasks, groups, plan, activities sub-resources (`/api/v1/projects/{id}/tasks|groups|plan|activities`). Related: `ProjectTemplates`, `ProjectFields`, `Tasks`.
- Fit: after an accepted invite, create a Project from a template to run onboarding. Convert Lead -> Deal first; projects link to deals.
- Webhook objects `project`, `task`, `board`, `phase` exist (v2 webhooks).

## Mailbox
- Read-mostly: `GET /api/v1/mailbox/mailThreads`, `/{id}`, `/{id}/mailMessages`, `GET /mailMessages/{id}`; `PUT`/`DELETE` thread. Scopes `mail:read|full`. 20 tokens for lists. **No endpoint to send mail** - sending goes through the app UI or Smart Email BCC; use our own mailer/Twilio for outbound.
- Fit: surface the latest thread on a person; do not build the invite flow on it.

Both are covered in `_sources/pages/Projects.md` and `Mailbox.md`; look up details in `endpoints.json`.
