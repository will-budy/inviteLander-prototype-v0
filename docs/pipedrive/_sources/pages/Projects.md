<!-- source: https://developers.pipedrive.com/docs/api/v1/Projects | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Projects represent ongoing, completed, or canceled projects per organization. Find: ✓ Cursor, Limit, Status Query Params, ✓ GET Requests, ✓ Responses ✓ and More."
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

[Get all projects GET /api/v2/projects](#getProjects)

[Get details of a project GET /api/v2/projects/{id}](#getProject)

[Returns project activities GET /api/v1/projects/{id}/activities](#getProjectActivities)

[List updates about project field values GET /api/v2/projects/{id}/changelog](#getProjectChangelog)

[Returns project groups GET /api/v1/projects/{id}/groups](#getProjectGroups)

[List permitted users GET /api/v2/projects/{id}/permittedUsers](#getProjectUsers)

[Returns project plan GET /api/v1/projects/{id}/plan](#getProjectPlan)

[Returns project tasks GET /api/v1/projects/{id}/tasks](#getProjectTasks)

[Get all archived projects GET /api/v2/projects/archived](#getArchivedProjects)

[Search projects GET /api/v2/projects/search](#searchProjects)

[Add a project POST /api/v2/projects](#addProject)

[Archive a project POST /api/v2/projects/{id}/archive](#archiveProject)

[Update a project PATCH /api/v2/projects/{id}](#updateProject)

[Update activity in project plan PUT /api/v1/projects/{id}/plan/activities/{activityId}](#putProjectPlanActivity)

[Update task in project plan PUT /api/v1/projects/{id}/plan/tasks/{taskId}](#putProjectPlanTask)

[Delete a project DELETE /api/v2/projects/{id}](#deleteProject)

[Project templates](https://developers.pipedrive.com/docs/api/v1/ProjectTemplates)

[Recents](https://developers.pipedrive.com/docs/api/v1/Recents)

[Roles](https://developers.pipedrive.com/docs/api/v1/Roles)

[Stages](https://developers.pipedrive.com/docs/api/v1/Stages)

[Tasks](https://developers.pipedrive.com/docs/api/v1/Tasks)

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

## Projects

Run in Postman

Projects represent ongoing, completed or canceled projects attached to an organization, person or to deals. Each project has an owner and must be placed in a phase. Each project consists of standard data fields but can also contain a number of custom fields. The custom fields can be recognized by long hashes as keys.

#### Get all projects

![Copy link]()

Returns all non-archived projects.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/projects

###### Query parameters

filter\_id

integer

If supplied, only projects matching the specified filter are returned

status

string

If supplied, includes only projects with the specified statuses. Possible values are `open`, `completed`, `canceled` and `deleted`. By default `deleted` projects are not returned.

phase\_id

integer

If supplied, only projects in the specified phase are returned

deal\_id

integer

If supplied, only projects associated with the specified deal are returned

person\_id

integer

If supplied, only projects associated with the specified person are returned

org\_id

integer

If supplied, only projects associated with the specified organization are returned

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 500 is allowed.

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get details of a project

![Copy link]()

Returns the details of a specific project. Custom fields appear as keys inside the `custom_fields` object.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

1

###### Request

GET

/api/v2/projects/{id}

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Returns project activities

![Copy link]()

Returns activities linked to a specific project.

API v1

##### Cost

20

###### Request

GET

/api/v1/projects/{id}/activities

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### List updates about project field values

![Copy link]()

Lists updates about field values of a project.

API v2

##### Cost

10

###### Request

GET

/api/v2/projects/{id}/changelog

###### Path parameters

id

integer

required

The ID of the project

###### Query parameters

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 500 is allowed.

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Returns project groups

![Copy link]()

Returns all active groups under a specific project.

API v1

##### Cost

20

###### Request

GET

/api/v1/projects/{id}/groups

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - "additional\_data":null

#### List permitted users

![Copy link]()

Lists the users permitted to access a project.

API v2

##### Cost

5

###### Request

GET

/api/v2/projects/{id}/permittedUsers

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Returns project plan

![Copy link]()

Returns information about items in a project plan. Items consists of tasks and activities and are linked to specific project phase and group.

API v1

##### Cost

20

###### Request

GET

/api/v1/projects/{id}/plan

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - "additional\_data":null

#### Returns project tasks

![Copy link]()

Returns tasks linked to a specific project.

API v1

##### Cost

20

###### Request

GET

/api/v1/projects/{id}/tasks

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get all archived projects

![Copy link]()

Returns all archived projects.

API v2

##### Cost

10

###### Request

GET

/api/v2/projects/archived

###### Query parameters

filter\_id

integer

If supplied, only projects matching the specified filter are returned

status

string

If supplied, includes only projects with the specified statuses. Possible values are `open`, `completed`, `canceled` and `deleted`. By default `deleted` projects are not returned.

phase\_id

integer

If supplied, only projects in the specified phase are returned

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 500 is allowed.

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Search projects

![Copy link]()

Searches all projects by title, description, notes and/or custom fields. This endpoint is a wrapper of [/v1/itemSearch](https://developers.pipedrive.com/docs/api/v1/ItemSearch#searchItem) with a narrower OAuth scope. Found projects can be filtered by person ID or organization ID.

API v2

Endpoint is in beta

##### Cost

20

###### Request

GET

/api/v2/projects/search

###### Query parameters

term

string

required

The search term to look for. Minimum 2 characters (or 1 if using `exact_match`). Please note that the search term has to be URL encoded.

fields

array

A comma-separated string array. The fields to perform the search from. Defaults to all of them. Only the following custom field types are searchable: `address`, `varchar`, `text`, `varchar_auto`, `double`, `monetary` and `phone`. Read more about searching by custom fields [here](https://support.pipedrive.com/en/article/search-finding-what-you-need#searching-by-custom-fields).

Values

custom\_fields

notes

title

description

exact\_match

boolean

When enabled, only full exact matches against the given term are returned. It is **not** case sensitive.

person\_id

integer

Will filter projects by the provided person ID

organization\_id

integer

Will filter projects by the provided organization ID

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 100 is allowed.

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - ▶"additional\_data":{ ... }

#### Add a project

![Copy link]()

Adds a new project. Custom fields should be wrapped in the `custom_fields` object.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

POST

/api/v2/projects

###### Body parameters

application/json

title

string

required

The title of the project

description

string

The description of the project

status

string

The status of the project

board\_id

integer

The ID of the board this project is associated with

phase\_id

integer

The ID of the phase this project is associated with

owner\_id

integer

The ID of the user who owns the project

start\_date

string

The start date of the project. Format: YYYY-MM-DD

Format

date

end\_date

string

The end date of the project. Format: YYYY-MM-DD

Format

date

deal\_ids

array

An array of IDs of the deals this project is associated with

person\_ids

array

An array of IDs of the persons this project is associated with

org\_ids

array

An array of IDs of the organizations this project is associated with

label\_ids

array

An array of IDs of the labels this project has

health\_status

integer

The health status of the project

template\_id

integer

The ID of the template the project will be based on. Only used when creating a new project.

custom\_fields

object

An object where each key represents a custom field. All custom fields are referenced as randomly generated 40-character hashes. To clear a custom field value, set it to `null`. For multi-option fields (field type `set`), use `null` to clear the selection — sending an empty array `[]` is not supported and will result in a validation error.

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Archive a project

![Copy link]()

Archives a project.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

POST

/api/v2/projects/{id}/archive

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a project

![Copy link]()

Updates the properties of a project.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

PATCH

/api/v2/projects/{id}

###### Path parameters

id

integer

required

The ID of the project

###### Body parameters

application/json

title

string

The title of the project

description

string

The description of the project

status

string

The status of the project

board\_id

integer

The ID of the board this project is associated with

phase\_id

integer

The ID of the phase this project is associated with

owner\_id

integer

The ID of the user who owns the project

start\_date

string

The start date of the project. Format: YYYY-MM-DD

Format

date

end\_date

string

The end date of the project. Format: YYYY-MM-DD

Format

date

deal\_ids

array

An array of IDs of the deals this project is associated with

person\_ids

array

An array of IDs of the persons this project is associated with

org\_ids

array

An array of IDs of the organizations this project is associated with

label\_ids

array

An array of IDs of the labels this project has

health\_status

integer

The health status of the project

template\_id

integer

The ID of the template the project will be based on. Only used when creating a new project.

custom\_fields

object

An object where each key represents a custom field. All custom fields are referenced as randomly generated 40-character hashes. To clear a custom field value, set it to `null`. For multi-option fields (field type `set`), use `null` to clear the selection — sending an empty array `[]` is not supported and will result in a validation error.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update activity in project plan

![Copy link]()

Updates an activity phase or group in a project.

API v1

##### Cost

10

###### Request

PUT

/api/v1/projects/{id}/plan/activities/{activityId}

###### Path parameters

id

integer

required

The ID of the project

activityId

integer

required

The ID of the activity

###### Body parameters

application/json

phase\_id

number

The ID of a phase on a project board

group\_id

number

The ID of a group on a project board

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Update task in project plan

![Copy link]()

Updates a task phase or group in a project.

API v1

##### Cost

10

###### Request

PUT

/api/v1/projects/{id}/plan/tasks/{taskId}

###### Path parameters

id

integer

required

The ID of the project

taskId

integer

required

The ID of the task

###### Body parameters

application/json

phase\_id

number

The ID of a phase on a project board

group\_id

number

The ID of a group on a project board

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Delete a project

![Copy link]()

Marks a project as deleted.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

DELETE

/api/v2/projects/{id}

###### Path parameters

id

integer

required

The ID of the project

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.