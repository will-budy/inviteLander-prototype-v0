<!-- source: https://developers.pipedrive.com/docs/api/v1/Notes | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Notes are pieces of textual information. View the endpoint references, including: ✓ String, Integer, and Number Parameters, ✓ GET, PUT, DELETE Requests ✓ and More."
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

[Get all notes GET /api/v1/notes](#getNotes)

[Get one note GET /api/v1/notes/{id}](#getNote)

[Get all comments for a note GET /api/v1/notes/{id}/comments](#getNoteComments)

[Get one comment GET /api/v1/notes/{id}/comments/{commentId}](#getComment)

[Add a note POST /api/v1/notes](#addNote)

[Add a comment to a note POST /api/v1/notes/{id}/comments](#addNoteComment)

[Update a note PUT /api/v1/notes/{id}](#updateNote)

[Update a comment related to a note PUT /api/v1/notes/{id}/comments/{commentId}](#updateCommentForNote)

[Delete a note DELETE /api/v1/notes/{id}](#deleteNote)

[Delete a comment related to a note DELETE /api/v1/notes/{id}/comments/{commentId}](#deleteComment)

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

## Notes

Run in Postman

Notes are pieces of textual (HTML-formatted) information that can be attached to deals, persons and organizations. Notes are usually displayed in the UI in chronological order – newest first – and in context with other updates regarding the item they are attached to. The maximum note size is approximately 100,000 characters (or 100KB per note).

#### Get all notes

![Copy link]()

Returns all notes.

API v1

##### Cost

20

###### Request

GET

/api/v1/notes

###### Query parameters

user\_id

integer

The ID of the user whose notes to fetch. If omitted, notes by all users will be returned.

lead\_id

string

The ID of the lead which notes to fetch. If omitted, notes about all leads will be returned.

Format

uuid

deal\_id

integer

The ID of the deal which notes to fetch. If omitted, notes about all deals will be returned.

person\_id

integer

The ID of the person whose notes to fetch. If omitted, notes about all persons will be returned.

org\_id

integer

The ID of the organization which notes to fetch. If omitted, notes about all organizations will be returned.

project\_id

integer

The ID of the project which notes to fetch. If omitted, notes about all projects will be returned.

task\_id

integer

The ID of the task which notes to fetch. If omitted, notes about all tasks will be returned.

start

integer

Pagination start

Default

0

limit

integer

Items shown per page

sort

string

The field names and sorting mode separated by a comma (`field_name_1 ASC`, `field_name_2 DESC`). Only first-level field keys are supported (no nested keys). Supported fields: `id`, `user_id`, `deal_id`, `person_id`, `org_id`, `content`, `add_time`, `update_time`.

start\_date

string

The date in format of YYYY-MM-DD from which notes to fetch

Format

date

end\_date

string

The date in format of YYYY-MM-DD until which notes to fetch to

Format

date

updated\_since

string

If set, only notes with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

Format

date-time

pinned\_to\_lead\_flag

number

If set, the results are filtered by note to lead pinning state

Values

0

1

pinned\_to\_deal\_flag

number

If set, the results are filtered by note to deal pinning state

Values

0

1

pinned\_to\_organization\_flag

number

If set, the results are filtered by note to organization pinning state

Values

0

1

pinned\_to\_person\_flag

number

If set, the results are filtered by note to person pinning state

Values

0

1

pinned\_to\_project\_flag

number

If set, the results are filtered by note to project pinning state

Values

0

1

pinned\_to\_task\_flag

number

If set, the results are filtered by note to task pinning state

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
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get one note

![Copy link]()

Returns details about a specific note.

API v1

##### Cost

2

###### Request

GET

/api/v1/notes/{id}

###### Path parameters

id

integer

required

The ID of the note

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get all comments for a note

![Copy link]()

Returns all comments associated with a note.

API v1

##### Cost

20

###### Request

GET

/api/v1/notes/{id}/comments

###### Path parameters

id

integer

required

The ID of the note

###### Query parameters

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
  - ▶"additional\_data":{ ... }

#### Get one comment

![Copy link]()

Returns the details of a comment.

API v1

##### Cost

2

###### Request

GET

/api/v1/notes/{id}/comments/{commentId}

###### Path parameters

id

integer

required

The ID of the note

commentId

string

required

The ID of the comment

Format

uuid

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a note

![Copy link]()

Adds a new note.

API v1

##### Cost

10

###### Request

POST

/api/v1/notes

###### Body parameters

application/json

content

string

required

The content of the note in HTML format. Subject to sanitization on the back-end.

lead\_id

string

The ID of the lead the note will be attached to. This property is required unless one of (`deal_id/person_id/org_id/project_id/task_id`) is specified.

Format

uuid

deal\_id

integer

The ID of the deal the note will be attached to. This property is required unless one of (`lead_id/person_id/org_id/project_id/task_id`) is specified.

person\_id

integer

The ID of the person this note will be attached to. This property is required unless one of (`deal_id/lead_id/org_id/project_id/task_id`) is specified.

org\_id

integer

The ID of the organization this note will be attached to. This property is required unless one of (`deal_id/lead_id/person_id/project_id/task_id`) is specified.

project\_id

integer

The ID of the project the note will be attached to. This property is required unless one of (`deal_id/lead_id/person_id/org_id/task_id`) is specified.

task\_id

integer

The ID of the task the note will be attached to. This property is required unless one of (`deal_id/lead_id/person_id/org_id/project_id`) is specified.

user\_id

integer

The ID of the user who will be marked as the author of the note. Only an admin can change the author.

add\_time

string

The optional creation date & time of the note in UTC. Can be set in the past or in the future. Format: YYYY-MM-DD HH:MM:SS

pinned\_to\_lead\_flag

If set, the results are filtered by note to lead pinning state (`lead_id` is also required)

Values

0

1

pinned\_to\_deal\_flag

If set, the results are filtered by note to deal pinning state (`deal_id` is also required)

Values

0

1

pinned\_to\_organization\_flag

If set, the results are filtered by note to organization pinning state (`org_id` is also required)

Values

0

1

pinned\_to\_person\_flag

If set, the results are filtered by note to person pinning state (`person_id` is also required)

Values

0

1

pinned\_to\_project\_flag

If set, the results are filtered by note to project pinning state (`project_id` is also required)

Values

0

1

pinned\_to\_task\_flag

If set, the results are filtered by note to task pinning state (`task_id` is also required)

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

#### Add a comment to a note

![Copy link]()

Adds a new comment to a note.

API v1

##### Cost

10

###### Request

POST

/api/v1/notes/{id}/comments

###### Path parameters

id

integer

required

The ID of the note

###### Body parameters

application/json

content

string

required

The content of the comment in HTML format. Subject to sanitization on the back-end.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a note

![Copy link]()

Updates a note.

API v1

##### Cost

10

###### Request

PUT

/api/v1/notes/{id}

###### Path parameters

id

integer

required

The ID of the note

###### Body parameters

application/json

content

string

The content of the note in HTML format. Subject to sanitization on the back-end.

lead\_id

string

The ID of the lead the note will be attached to

Format

uuid

deal\_id

integer

The ID of the deal the note will be attached to

person\_id

integer

The ID of the person the note will be attached to

org\_id

integer

The ID of the organization the note will be attached to

project\_id

integer

The ID of the project the note will be attached to

task\_id

integer

The ID of the task the note will be attached to

user\_id

integer

The ID of the user who will be marked as the author of the note. Only an admin can change the author.

add\_time

string

The optional creation date & time of the note in UTC. Can be set in the past or in the future. Format: YYYY-MM-DD HH:MM:SS

pinned\_to\_lead\_flag

If set, the results are filtered by note to lead pinning state (`lead_id` is also required)

Values

0

1

pinned\_to\_deal\_flag

If set, the results are filtered by note to deal pinning state (`deal_id` is also required)

Values

0

1

pinned\_to\_organization\_flag

If set, the results are filtered by note to organization pinning state (`org_id` is also required)

Values

0

1

pinned\_to\_person\_flag

If set, the results are filtered by note to person pinning state (`person_id` is also required)

Values

0

1

pinned\_to\_project\_flag

If set, the results are filtered by note to project pinning state (`project_id` is also required)

Values

0

1

pinned\_to\_task\_flag

If set, the results are filtered by note to task pinning state (`task_id` is also required)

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

#### Update a comment related to a note

![Copy link]()

Updates a comment related to a note.

API v1

##### Cost

10

###### Request

PUT

/api/v1/notes/{id}/comments/{commentId}

###### Path parameters

id

integer

required

The ID of the note

commentId

string

required

The ID of the comment

Format

uuid

###### Body parameters

application/json

content

string

required

The content of the comment in HTML format. Subject to sanitization on the back-end.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a note

![Copy link]()

Deletes a specific note.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/notes/{id}

###### Path parameters

id

integer

required

The ID of the note

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "data":true

#### Delete a comment related to a note

![Copy link]()

Deletes a comment.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/notes/{id}/comments/{commentId}

###### Path parameters

id

integer

required

The ID of the note

commentId

string

required

The ID of the comment

Format

uuid

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "data":true

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.