<!-- source: https://developers.pipedrive.com/docs/api/v1/Tasks | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Tasks represent actions related to a project. See info on: ✓ Project, Assignee ID Query Params, ✓ Title, Description Body Params, ✓ PUT, POST Requests ✓ and More."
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

[Get all tasks GET /api/v2/tasks](#getTasks)

[Get details of a task GET /api/v2/tasks/{id}](#getTask)

[Add a task POST /api/v2/tasks](#addTask)

[Update a task PATCH /api/v2/tasks/{id}](#updateTask)

[Delete a task DELETE /api/v2/tasks/{id}](#deleteTask)

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

## Tasks

Run in Postman

Tasks represent actions that need to be completed and must be associated with a project. Tasks have an optional due date, can be assigned to a user and can have subtasks.

#### Get all tasks

![Copy link]()

Returns all tasks.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

Endpoint is in beta

##### Cost

10

###### Request

GET

/api/v2/tasks

###### Query parameters

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 500 is allowed.

is\_done

boolean

Whether the task is done or not. If omitted, both done and not done tasks are returned.

is\_milestone

boolean

Whether the task is a milestone or not. If omitted, both milestone and non-milestone tasks are returned.

assignee\_id

integer

If supplied, only tasks assigned to this user are returned

project\_id

integer

If supplied, only tasks belonging to this project are returned

parent\_task\_id

string

If `null` is supplied, only root-level tasks (without a parent) are returned. If an integer is supplied, only subtasks of that specific task are returned. By default all tasks are returned.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get details of a task

![Copy link]()

Returns the details of a specific task.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

Endpoint is in beta

##### Cost

1

###### Request

GET

/api/v2/tasks/{id}

###### Path parameters

id

integer

required

The ID of the task

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Add a task

![Copy link]()

Adds a new task.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

Endpoint is in beta

##### Cost

5

###### Request

POST

/api/v2/tasks

###### Body parameters

application/json

title

string

required

The title of the task

project\_id

integer

required

The ID of the project this task is associated with

parent\_task\_id

integer

The ID of the parent task. Cannot be the ID of a task that is already a subtask.

description

string

The description of the task

done

integer

Whether the task is done or not. `0` = Not done, `1` = Done.

Values

0

1

milestone

integer

Whether the task is a milestone or not. `0` = Not a milestone, `1` = Milestone.

Values

0

1

due\_date

string

The due date of the task. Format: YYYY-MM-DD.

Format

date

start\_date

string

The start date of the task. Format: YYYY-MM-DD.

Format

date

assignee\_id

integer

The ID of the user assigned to the task. When set, the `assignee_ids` field will be overwritten with this value.

assignee\_ids

array

The IDs of users assigned to the task. When set, the `assignee_id` field will be set to the first value in this array, or `null` if empty.

priority

integer

The priority of the task

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Update a task

![Copy link]()

Updates a task.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

Endpoint is in beta

##### Cost

5

###### Request

PATCH

/api/v2/tasks/{id}

###### Path parameters

id

integer

required

The ID of the task

###### Body parameters

application/json

title

string

The title of the task

project\_id

integer

The ID of the project this task is associated with

parent\_task\_id

integer

The ID of the parent task. Cannot be the ID of a task that is already a subtask.

description

string

The description of the task

done

integer

Whether the task is done or not. `0` = Not done, `1` = Done.

Values

0

1

milestone

integer

Whether the task is a milestone or not. `0` = Not a milestone, `1` = Milestone.

Values

0

1

due\_date

string

The due date of the task. Format: YYYY-MM-DD.

Format

date

start\_date

string

The start date of the task. Format: YYYY-MM-DD.

Format

date

assignee\_id

integer

The ID of the user assigned to the task. When set, the `assignee_ids` field will be overwritten with this value.

assignee\_ids

array

The IDs of users assigned to the task. When set, the `assignee_id` field will be set to the first value in this array, or `null` if empty.

priority

integer

The priority of the task

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Delete a task

![Copy link]()

Marks a task as deleted. If the task has subtasks, those will also be deleted.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

Endpoint is in beta

##### Cost

3

###### Request

DELETE

/api/v2/tasks/{id}

###### Path parameters

id

integer

required

The ID of the task

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.