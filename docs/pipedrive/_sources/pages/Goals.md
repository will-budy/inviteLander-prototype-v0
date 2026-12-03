<!-- source: https://developers.pipedrive.com/docs/api/v1/Goals | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "There are three types of goals - company, team and user. View details for: ✓ Query and Path Parameters, ✓ GET, POST, PUT, DELETE Requests and More."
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

[Get result of a goal GET /api/v1/goals/{id}/results](#getGoalResult)

[Find goals GET /api/v1/goals/find](#getGoals)

[Add a new goal POST /api/v1/goals](#addGoal)

[Update existing goal PUT /api/v1/goals/{id}](#updateGoal)

[Delete existing goal DELETE /api/v1/goals/{id}](#deleteGoal)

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

## Goals

Run in Postman

Goals help your team meet your sales targets. There are three types of goals - company, team and user.

#### Get result of a goal

![Copy link]()

Gets the progress of a goal for the specified period.

API v1

##### Cost

20

###### Request

GET

/api/v1/goals/{id}/results

###### Path parameters

id

string

required

The ID of the goal that the results are looked for

###### Query parameters

period.start

string

required

The start date of the period for which to find the goal's progress. Format: YYYY-MM-DD. This date must be the same or after the goal duration start date.

Format

date

period.end

string

required

The end date of the period for which to find the goal's progress. Format: YYYY-MM-DD. This date must be the same or before the goal duration end date.

Format

date

timezone

string

The IANA timezone to use when evaluating period boundaries (e.g. `America/Sao_Paulo`). The start and end of the period are interpreted in this timezone. If omitted, defaults to the timezone of the user making the request.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":20000
  - "statusText":"OK"
  - "service":"statistics-goals-api"
  - ▶"data":{ ... }

#### Find goals

![Copy link]()

Returns data about goals based on criteria. For searching, append `{searchField}={searchValue}` to the URL, where `searchField` can be any one of the lowest-level fields in dot-notation (e.g. `type.params.pipeline_id`; `title`). `searchValue` should be the value you are looking for on that field. Additionally, `is_active=<true|false>` can be provided to search for only active/inactive goals. When providing `period.start`, `period.end` must also be provided and vice versa.

API v1

##### Cost

20

###### Request

GET

/api/v1/goals/find

###### Query parameters

type.name

string

The type of the goal. If provided, everyone's goals will be returned.

Values

deals\_won

deals\_progressed

activities\_completed

activities\_added

deals\_started

title

string

The title of the goal

is\_active

boolean

Whether the goal is active or not

Default

true

assignee.id

integer

The ID of the user who's goal to fetch. When omitted, only your goals will be returned.

assignee.type

string

The type of the goal's assignee. If provided, everyone's goals will be returned.

Values

person

company

team

expected\_outcome.target

number

The numeric value of the outcome. If provided, everyone's goals will be returned.

expected\_outcome.tracking\_metric

string

The tracking metric of the expected outcome of the goal. If provided, everyone's goals will be returned.

Values

quantity

sum

expected\_outcome.currency\_id

integer

The numeric ID of the goal's currency. Only applicable to goals with `expected_outcome.tracking_metric` with value `sum`. If provided, everyone's goals will be returned.

type.params.pipeline\_id

array

An array of pipeline IDs or `null` for all pipelines. If provided, everyone's goals will be returned.

type.params.stage\_id

integer

The ID of the stage. Applicable to only `deals_progressed` type of goals. If provided, everyone's goals will be returned.

type.params.activity\_type\_id

array

An array of IDs or `null` for all activity types. Only applicable for `activities_completed` and/or `activities_added` types of goals. If provided, everyone's goals will be returned.

period.start

string

The start date of the period for which to find goals. Date in format of YYYY-MM-DD. When `period.start` is provided, `period.end` must be provided too.

Format

date

period.end

string

The end date of the period for which to find goals. Date in format of YYYY-MM-DD.

Format

date

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":20000
  - "statusText":"OK"
  - "service":"statistics-goals-api"
  - ▶"data":{ ... }

#### Add a new goal

![Copy link]()

Adds a new goal. Along with adding a new goal, a report is created to track the progress of your goal.

API v1

##### Cost

10

###### Request

POST

/api/v1/goals

###### Body parameters

application/json

title

string

The title of the goal

assignee

object

required

Who this goal is assigned to. It requires the following JSON structure: `{ "id": "1", "type": "person" }`. `type` can be either `person`, `company` or `team`. ID of the assignee person, company or team.

type

object

required

The type of the goal. It requires the following JSON structure: `{ "name": "deals_started", "params": { "pipeline_id": [1, 2], "activity_type_id": [9] } }`. Type can be one of: `deals_won`, `deals_progressed`, `activities_completed`, `activities_added`, `deals_started` or `revenue_forecast`. `params` can include `pipeline_id`, `stage_id` or `activity_type_id`. `stage_id` is related to only `deals_progressed` type of goals and `activity_type_id` to `activities_completed` or `activities_added` types of goals. The `pipeline_id` and `activity_type_id` need to be given as an array of integers. To track the goal in all pipelines, set `pipeline_id` as `null` and similarly, to track the goal for all activities, set `activity_type_id` as `null`.”

expected\_outcome

object

required

The expected outcome of the goal. Expected outcome can be tracked either by `quantity` or by `sum`. It requires the following JSON structure: `{ "target": "50", "tracking_metric": "quantity" }` or `{ "target": "50", "tracking_metric": "sum", "currency_id": 1 }`. `currency_id` should only be added to `sum` type of goals.

duration

object

required

The date when the goal starts and ends. It requires the following JSON structure: `{ "start": "2019-01-01", "end": "2022-12-31" }`. Date in format of YYYY-MM-DD. "end" can be set to `null` for an infinite, open-ended goal.

interval

string

required

The interval of the goal

Values

weekly

monthly

quarterly

yearly

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":20000
  - "statusText":"OK"
  - "service":"statistics-goals-api"
  - ▶"data":{ ... }

#### Update existing goal

![Copy link]()

Updates an existing goal.

API v1

##### Cost

10

###### Request

PUT

/api/v1/goals/{id}

###### Path parameters

id

string

required

The ID of the goal

###### Body parameters

application/json

title

string

The title of the goal

assignee

object

Who this goal is assigned to. It requires the following JSON structure: `{ "id": "1", "type": "person" }`. `type` can be either `person`, `company` or `team`. ID of the assignee person, company or team.

type

object

The type of the goal. It requires the following JSON structure: `{ "name": "deals_started", "params": { "pipeline_id": [1, 2], "activity_type_id": [9] } }`. Type can be one of: `deals_won`, `deals_progressed`, `activities_completed`, `activities_added`, `deals_started` or `revenue_forecast`. `params` can include `pipeline_id`, `stage_id` or `activity_type_id`. `stage_id` is related to only `deals_progressed` type of goals and `activity_type_id` to `activities_completed` or `activities_added` types of goals. The `pipeline_id` and `activity_type_id` need to be given as an array of integers. To track the goal in all pipelines, set `pipeline_id` as `null` and similarly, to track the goal for all activities, set `activity_type_id` as `null`.”

expected\_outcome

object

The expected outcome of the goal. Expected outcome can be tracked either by `quantity` or by `sum`. It requires the following JSON structure: `{ "target": "50", "tracking_metric": "quantity" }` or `{ "target": "50", "tracking_metric": "sum", "currency_id": 1 }`. `currency_id` should only be added to `sum` type of goals.

duration

object

The date when the goal starts and ends. It requires the following JSON structure: `{ "start": "2019-01-01", "end": "2022-12-31" }`. Date in format of YYYY-MM-DD. "end" can be set to `null` for an infinite, open-ended goal.

interval

string

The interval of the goal

Values

weekly

monthly

quarterly

yearly

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":20000
  - "statusText":"OK"
  - "service":"statistics-goals-api"
  - ▶"data":{ ... }

#### Delete existing goal

![Copy link]()

Marks a goal as deleted.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/goals/{id}

###### Path parameters

id

string

required

The ID of the goal

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - "statusCode":20000
  - "statusText":"OK"
  - "service":"statistics-goals-api"

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.