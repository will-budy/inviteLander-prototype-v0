<!-- source: https://developers.pipedrive.com/docs/api/v1/Mailbox | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Mailbox serves as the email control hub and pipe inside Pipedrive. View details on: ✓ URL Endpoint Parameters, ✓ Responses, ✓ GET, PUT, DELETE Requests ✓ and More."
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

[Get one mail message GET /api/v1/mailbox/mailMessages/{id}](#getMailMessage)

[Get mail threads GET /api/v1/mailbox/mailThreads](#getMailThreads)

[Get one mail thread GET /api/v1/mailbox/mailThreads/{id}](#getMailThread)

[Get all mail messages of mail thread GET /api/v1/mailbox/mailThreads/{id}/mailMessages](#getMailThreadMessages)

[Update mail thread details PUT /api/v1/mailbox/mailThreads/{id}](#updateMailThreadDetails)

[Delete mail thread DELETE /api/v1/mailbox/mailThreads/{id}](#deleteMailThread)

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

## Mailbox

Run in Postman

Mailbox was designed to be the email control hub inside Pipedrive. Pipedrive supports all major providers (including Gmail, Outlook and also custom IMAP/SMTP). There are 2 options for syncing user emails: 2-way sync: Mail Connection is established with the mail provider (example Gmail). There can be only 1 active Mail Connection per user in company. 1-way sync: SmartBCC feature which stores the copies of email messages to Pipedrive by adding the SmartBCC specific address to mail recipients.

#### Get one mail message

![Copy link]()

Returns data about a specific mail message.

API v1

##### Cost

2

###### Request

GET

/api/v1/mailbox/mailMessages/{id}

###### Path parameters

id

integer

required

The ID of the mail message to fetch

###### Query parameters

include\_body

number

Whether to include the full message body or not. `0` = Don't include, `1` = Include.

Default

0

Values

0

1

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":2000
  - "statusText":"Success"
  - "service":"email-api"
  - ▶"data":{ ... }

#### Get mail threads

![Copy link]()

Returns mail threads in a specified folder ordered by the most recent message within.

API v1

##### Cost

20

###### Request

GET

/api/v1/mailbox/mailThreads

###### Query parameters

folder

string

required

The type of folder to fetch

Default

inbox

Values

inbox

drafts

sent

archive

start

integer

Pagination start

Default

0

limit

integer

Items shown per page

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get one mail thread

![Copy link]()

Returns a specific mail thread.

API v1

##### Cost

20

###### Request

GET

/api/v1/mailbox/mailThreads/{id}

###### Path parameters

id

integer

required

The ID of the mail thread

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get all mail messages of mail thread

![Copy link]()

Returns all the mail messages inside a specified mail thread.

API v1

##### Cost

20

###### Request

GET

/api/v1/mailbox/mailThreads/{id}/mailMessages

###### Path parameters

id

integer

required

The ID of the mail thread

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Update mail thread details

![Copy link]()

Updates the properties of a mail thread.

API v1

##### Cost

10

###### Request

PUT

/api/v1/mailbox/mailThreads/{id}

###### Path parameters

id

integer

required

The ID of the mail thread

###### Body parameters

application/x-www-form-urlencoded

deal\_id

integer

The ID of the deal this thread is associated with

lead\_id

string

The ID of the lead this thread is associated with

Format

uuid

shared\_flag

Whether this thread is shared with other users in your company

Values

0

1

read\_flag

Whether this thread is read or unread

Values

0

1

archived\_flag

Whether this thread is archived or not. You can only archive threads that belong to Inbox folder. Archived threads will disappear from Inbox.

Values

0

1

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete mail thread

![Copy link]()

Marks a mail thread as deleted.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/mailbox/mailThreads/{id}

###### Path parameters

id

integer

required

The ID of the mail thread

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":2000
  - "statusText":"Success"
  - "service":"email-api"
  - ▶"data":{ ... }

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.