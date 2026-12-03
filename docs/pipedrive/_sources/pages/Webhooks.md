<!-- source: https://developers.pipedrive.com/docs/api/v1/Webhooks | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "When using a webhook API, you can do the following: ✓ Get all Webhooks, ✓ Create, Delete, or Add Webhooks, ✓ Use Integers/Strings Parameters ✓ and More."
---

API Reference

###### API Reference

[Getting started](https://developers.pipedrive.com/docs/api/v1)

###### Endpoints

[Activities](https://developers.pipedrive.com/docs/api/v1/Activities)

[Activity fields](https://developers.pipedrive.com/docs/api/v1/ActivityFields)

[Activity types](https://developers.pipedrive.com/docs/api/v1/ActivityTypes)

[Beta](https://developers.pipedrive.com/docs/api/v1/Beta)

[Billing](https://developers.pipedrive.com/docs/api/v1/Billing)

[Call logs](https://developers.pipedrive.com/docs/api/v1/CallLogs)

[Channels](https://developers.pipedrive.com/docs/api/v1/Channels)

[Currencies](https://developers.pipedrive.com/docs/api/v1/Currencies)

[Deal fields](https://developers.pipedrive.com/docs/api/v1/DealFields)

[Deal installments](https://developers.pipedrive.com/docs/api/v1/DealInstallments)

[Deal products](https://developers.pipedrive.com/docs/api/v1/DealProducts)

[Deals](https://developers.pipedrive.com/docs/api/v1/Deals)

[Files](https://developers.pipedrive.com/docs/api/v1/Files)

[Filters](https://developers.pipedrive.com/docs/api/v1/Filters)

[Goals](https://developers.pipedrive.com/docs/api/v1/Goals)

[Item search](https://developers.pipedrive.com/docs/api/v1/ItemSearch)

[Lead fields](https://developers.pipedrive.com/docs/api/v1/LeadFields)

[Lead labels](https://developers.pipedrive.com/docs/api/v1/LeadLabels)

[Leads](https://developers.pipedrive.com/docs/api/v1/Leads)

[Lead sources](https://developers.pipedrive.com/docs/api/v1/LeadSources)

[Legacy teams](https://developers.pipedrive.com/docs/api/v1/LegacyTeams)

[Mailbox](https://developers.pipedrive.com/docs/api/v1/Mailbox)

[Meetings](https://developers.pipedrive.com/docs/api/v1/Meetings)

[Note fields](https://developers.pipedrive.com/docs/api/v1/NoteFields)

[Notes](https://developers.pipedrive.com/docs/api/v1/Notes)

[OAuth 2.0](https://developers.pipedrive.com/docs/api/v1/Oauth)

[Organization fields](https://developers.pipedrive.com/docs/api/v1/OrganizationFields)

[Organization relationships](https://developers.pipedrive.com/docs/api/v1/OrganizationRelationships)

[Organizations](https://developers.pipedrive.com/docs/api/v1/Organizations)

[Permission sets](https://developers.pipedrive.com/docs/api/v1/PermissionSets)

[Person fields](https://developers.pipedrive.com/docs/api/v1/PersonFields)

[Persons](https://developers.pipedrive.com/docs/api/v1/Persons)

[Pipelines](https://developers.pipedrive.com/docs/api/v1/Pipelines)

[Product fields](https://developers.pipedrive.com/docs/api/v1/ProductFields)

[Products](https://developers.pipedrive.com/docs/api/v1/Products)

[Project boards](https://developers.pipedrive.com/docs/api/v1/ProjectBoards)

[Project fields](https://developers.pipedrive.com/docs/api/v1/ProjectFields)

[Project phases](https://developers.pipedrive.com/docs/api/v1/ProjectPhases)

[Projects](https://developers.pipedrive.com/docs/api/v1/Projects)

[Project templates](https://developers.pipedrive.com/docs/api/v1/ProjectTemplates)

[Recents](https://developers.pipedrive.com/docs/api/v1/Recents)

[Roles](https://developers.pipedrive.com/docs/api/v1/Roles)

[Stages](https://developers.pipedrive.com/docs/api/v1/Stages)

[Tasks](https://developers.pipedrive.com/docs/api/v1/Tasks)

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

[Get all Webhooks GET /api/v1/webhooks](#getWebhooks)

[Create a new Webhook POST /api/v1/webhooks](#addWebhook)

[Delete existing Webhook DELETE /api/v1/webhooks/{id}](#deleteWebhook)

## Webhooks

Run in Postman

See [the guide for Webhooks](https://pipedrive.readme.io/docs/guide-for-webhooks-v2?ref=api_reference) for more information.

#### Get all Webhooks

![Copy link]()

Returns data about all the Webhooks of a company.

API v1

##### Cost

10

###### Request

GET

/api/v1/webhooks

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "status":"ok"
  - "success":true
  - ▶"data":\[ ... ]

#### Create a new Webhook

![Copy link]()

Creates a new Webhook and returns its details. Note that specifying an event which triggers the Webhook combines 2 parameters - `event_action` and `event_object`. E.g., use `*.*` for getting notifications about all events, `create.deal` for any newly added deals, `delete.persons` for any deleted persons, etc. See [the guide for Webhooks](https://pipedrive.readme.io/docs/guide-for-webhooks-v2?ref=api_reference) for more details.

API v1

##### Cost

10

###### Request

POST

/api/v1/webhooks

###### Body parameters

application/json

subscription\_url

string

required

A full, valid, publicly accessible URL which determines where to send the notifications. Please note that you cannot use Pipedrive API endpoints as the `subscription_url` and the chosen URL must not redirect to another link.

event\_action

string

required

The type of action to receive notifications about. Wildcard will match all supported actions.

Values

create

change

delete

\*

event\_object

string

required

The type of object to receive notifications about. Wildcard will match all supported objects.

Values

activity

deal

lead

note

organization

person

pipeline

product

stage

user

\*

name

string

required

The webhook's name

user\_id

integer

The ID of the user that this webhook will be authorized with. You have the option to use a different user's `user_id`. If it is not set, the current user's `user_id` will be used. As each webhook event is checked against a user's permissions, the webhook will only be sent if the user has access to the specified object(s). If you want to receive notifications for all events, please use a top-level admin user’s `user_id`.

http\_auth\_user

string

The HTTP basic auth username of the subscription URL endpoint (if required)

http\_auth\_password

string

The HTTP basic auth password of the subscription URL endpoint (if required)

version

string

The webhook's version. NB! Webhooks v2 is the default from March 17th, 2025. See [this Changelog post](https://developers.pipedrive.com/changelog/post/breaking-change-webhooks-v2-will-become-the-new-default-version) for more details.

Default

2.0

Values

1.0

2.0

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "status":"ok"
  - "success":true
  - ▶"data":{ ... }

#### Delete existing Webhook

![Copy link]()

Deletes the specified Webhook.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/webhooks/{id}

###### Path parameters

id

integer

required

The ID of the Webhook to delete

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "status":"ok"
  - "success":true

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.