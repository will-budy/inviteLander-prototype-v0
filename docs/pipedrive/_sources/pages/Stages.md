<!-- source: https://developers.pipedrive.com/docs/api/v1/Stages | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Stages is a bucket that can hold a number of deals for pipelines. Find: ✓ Integer/String Query Parameters, ✓ GET, POST, PATCH, DELETE Requests, ✓ Responses ✓ and More."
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

[Get all stages GET /api/v2/stages](#getStages)

[Get one stage GET /api/v2/stages/{id}](#getStage)

[Get deals in a stage GET /api/v1/stages/{id}/deals](#getStageDeals)

[Add a new stage POST /api/v2/stages](#addStage)

[Update stage details PATCH /api/v2/stages/{id}](#updateStage)

[Delete a stage DELETE /api/v2/stages/{id}](#deleteStage)

[Tasks](https://developers.pipedrive.com/docs/api/v1/Tasks)

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

## Stages

Run in Postman

Stage is a logical component of a pipeline, and essentially a bucket that can hold a number of deals. In the context of the pipeline a stage belongs to, it has an order number which defines the order of stages in that pipeline.

#### Get all stages

![Copy link]()

Returns data about all stages.

API v2

##### Cost

5

###### Request

GET

/api/v2/stages

###### Query parameters

pipeline\_id

integer

The ID of the pipeline to fetch stages for. If omitted, stages for all pipelines will be fetched.

sort\_by

string

The field to sort by. Supported fields: `id`, `update_time`, `add_time`, `order_nr`.

Default

id

Values

id

update\_time

add\_time

order\_nr

sort\_direction

string

The sorting direction. Supported values: `asc`, `desc`.

Default

asc

Values

asc

desc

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

#### Get one stage

![Copy link]()

Returns data about a specific stage.

API v2

##### Cost

1

###### Request

GET

/api/v2/stages/{id}

###### Path parameters

id

integer

required

The ID of the stage

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get deals in a stage

![Copy link]()

Lists deals in a specific stage. If no parameters are provided open deals owned by the authorized user will be returned.  
This endpoint has been deprecated. Please use [GET /api/v2/deals?stage\_id={id}](https://developers.pipedrive.com/docs/api/v1/Deals#getDeals) instead.

Deprecated endpoint

##### Cost

20

###### Request

GET

/api/v1/stages/{id}/deals

###### Path parameters

id

integer

required

The ID of the stage

###### Query parameters

filter\_id

integer

If supplied, only deals matching the given filter will be returned

user\_id

integer

If supplied, `filter_id` will not be considered and only deals owned by the given user will be returned. If omitted, deals owned by the authorized user will be returned.

everyone

number

If supplied, `filter_id` and `user_id` will not be considered – instead, deals owned by everyone will be returned

Values

0

1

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

#### Add a new stage

![Copy link]()

Adds a new stage, returns the ID upon success.

API v2

##### Cost

5

###### Request

POST

/api/v2/stages

###### Body parameters

application/json

name

string

required

The name of the stage

pipeline\_id

integer

required

The ID of the pipeline to add stage to

deal\_probability

integer

The success probability percentage of the deal. Used/shown when deal weighted values are used.

is\_deal\_rot\_enabled

boolean

Whether deals in this stage can become rotten

days\_to\_rotten

integer

The number of days the deals not updated in this stage would become rotten. Applies only if the `is_deal_rot_enabled` is set.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update stage details

![Copy link]()

Updates the properties of a stage.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/stages/{id}

###### Path parameters

id

integer

required

The ID of the stage

###### Body parameters

application/json

name

string

The name of the stage

pipeline\_id

integer

The ID of the pipeline to add stage to

deal\_probability

integer

The success probability percentage of the deal. Used/shown when deal weighted values are used.

is\_deal\_rot\_enabled

boolean

Whether deals in this stage can become rotten

days\_to\_rotten

integer

The number of days the deals not updated in this stage would become rotten. Applies only if the `is_deal_rot_enabled` is set.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a stage

![Copy link]()

Marks a stage as deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/stages/{id}

###### Path parameters

id

integer

required

The ID of the stage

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