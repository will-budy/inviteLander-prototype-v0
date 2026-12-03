<!-- source: https://developers.pipedrive.com/docs/api/v1/CallLogs | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "View and reference details on 'CallLogs' endpoints: ✓ URL endpoint Query/Path Parameters, ✓ Responses, ✓ GET/POST/DELETE Requests ✓ and More."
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

[Get all call logs assigned to a particular user GET /api/v1/callLogs](#getUserCallLogs)

[Get details of a call log GET /api/v1/callLogs/{id}](#getCallLog)

[Add a call log POST /api/v1/callLogs](#addCallLog)

[Attach an audio file to the call log POST /api/v1/callLogs/{id}/recordings](#addCallLogAudioFile)

[Delete a call log DELETE /api/v1/callLogs/{id}](#deleteCallLog)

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

## CallLogs

Run in Postman

Call logs describe the outcome of a phone call managed by an integrated provider. Since these logs are also considered activities, they can be associated with a deal or a lead, a person and/or an organization. Call logs do differ from other activities, as they only receive the information needed to describe the phone call.

#### Get all call logs assigned to a particular user

![Copy link]()

Returns all call logs assigned to a particular user.

API v1

##### Cost

20

###### Request

GET

/api/v1/callLogs

###### Query parameters

start

integer

Pagination start

Default

0

limit

integer

For pagination, the limit of entries to be returned. The upper limit is 50.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get details of a call log

![Copy link]()

Returns details of a specific call log.

API v1

##### Cost

2

###### Request

GET

/api/v1/callLogs/{id}

###### Path parameters

id

string

required

The ID received when you create the call log

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a call log

![Copy link]()

Adds a new call log.

API v1

##### Cost

10

###### Request

POST

/api/v1/callLogs

###### Body parameters

application/json

user\_id

integer

The ID of the owner of the call log. Please note that a user without account settings access cannot create call logs for other users.

activity\_id

integer

If specified, this activity will be converted into a call log, with the information provided. When this field is used, you don't need to specify `deal_id`, `person_id` or `org_id`, as they will be ignored in favor of the values already available in the activity. The `activity_id` must refer to a `call` type activity.

subject

string

The name of the activity this call is attached to

duration

string

The duration of the call in seconds

outcome

string

required

Describes the outcome of the call

Values

connected

no\_answer

left\_message

left\_voicemail

wrong\_number

busy

from\_phone\_number

string

The number that made the call

to\_phone\_number

string

required

The number called

start\_time

string

required

The date and time of the start of the call in UTC. Format: YYYY-MM-DD HH:MM:SS.

Format

date-time

end\_time

string

required

The date and time of the end of the call in UTC. Format: YYYY-MM-DD HH:MM:SS.

Format

date-time

person\_id

integer

The ID of the person this call is associated with

org\_id

integer

The ID of the organization this call is associated with

deal\_id

integer

The ID of the deal this call is associated with. A call log can be associated with either a deal or a lead, but not both at once.

lead\_id

string

The ID of the lead in the UUID format this call is associated with. A call log can be associated with either a deal or a lead, but not both at once.

Format

uuid

note

string

The note for the call log in HTML format

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Attach an audio file to the call log

![Copy link]()

Adds an audio recording to the call log. That audio can be played by those who have access to the call log object.

API v1

##### Cost

10

###### Request

POST

/api/v1/callLogs/{id}/recordings

###### Path parameters

id

string

required

The ID received when you create the call log

###### Body parameters

multipart/form-data

file

string

required

Audio file supported by the HTML5 specification

Format

binary

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true

#### Delete a call log

![Copy link]()

Deletes a call log. If there is an audio recording attached to it, it will also be deleted. The related activity will not be removed by this request. If you want to remove the related activities, please use the endpoint which is specific for activities.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/callLogs/{id}

###### Path parameters

id

string

required

The ID received when you create the call log

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.