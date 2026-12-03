<!-- source: https://developers.pipedrive.com/docs/api/v1/Pipelines | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "A Pipeline CRM API is essentially an ordered collection of stages. Find details on: ✓ GET, POST, PATCH, DELETE Requests, ✓ Path/Body Params, ✓ Responses ✓ and More."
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

[Get all pipelines GET /api/v2/pipelines](#getPipelines)

[Get one pipeline GET /api/v2/pipelines/{id}](#getPipeline)

[Get deals conversion rates in pipeline GET /api/v1/pipelines/{id}/conversion\_statistics](#getPipelineConversionStatistics)

[Get deals in a pipeline GET /api/v1/pipelines/{id}/deals](#getPipelineDeals)

[Get deals movements in pipeline GET /api/v1/pipelines/{id}/movement\_statistics](#getPipelineMovementStatistics)

[Add a new pipeline POST /api/v2/pipelines](#addPipeline)

[Update a pipeline PATCH /api/v2/pipelines/{id}](#updatePipeline)

[Delete a pipeline DELETE /api/v2/pipelines/{id}](#deletePipeline)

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

## Pipelines

Run in Postman

Pipelines are essentially ordered collections of stages.

#### Get all pipelines

![Copy link]()

Returns data about all pipelines.

API v2

##### Cost

5

###### Request

GET

/api/v2/pipelines

###### Query parameters

sort\_by

string

The field to sort by. Supported fields: `id`, `update_time`, `add_time`.

Default

id

Values

id

update\_time

add\_time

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

#### Get one pipeline

![Copy link]()

Returns data about a specific pipeline.

API v2

##### Cost

1

###### Request

GET

/api/v2/pipelines/{id}

###### Path parameters

id

integer

required

The ID of the pipeline

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get deals conversion rates in pipeline

![Copy link]()

Returns all stage-to-stage conversion and pipeline-to-close rates for the given time period.

API v1

##### Cost

40

###### Request

GET

/api/v1/pipelines/{id}/conversion\_statistics

###### Path parameters

id

integer

required

The ID of the pipeline

###### Query parameters

start\_date

string

required

The start of the period. Date in format of YYYY-MM-DD.

Format

date

end\_date

string

required

The end of the period. Date in format of YYYY-MM-DD.

Format

date

user\_id

integer

The ID of the user who's pipeline metrics statistics to fetch. If omitted, the authorized user will be used.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get deals in a pipeline

![Copy link]()

Lists deals in a specific pipeline across all its stages. If no parameters are provided open deals owned by the authorized user will be returned.  
This endpoint has been deprecated. Please use [GET /api/v2/deals?pipeline\_id={id}](https://developers.pipedrive.com/docs/api/v1/Deals#getDeals) instead.

Deprecated endpoint

##### Cost

20

###### Request

GET

/api/v1/pipelines/{id}/deals

###### Path parameters

id

integer

required

The ID of the pipeline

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

stage\_id

integer

If supplied, only deals within the given stage will be returned

start

integer

Pagination start

Default

0

limit

integer

Items shown per page

get\_summary

number

Whether to include a summary of the pipeline in the `additional_data` or not

Values

0

1

totals\_convert\_currency

string

The 3-letter currency code of any of the supported currencies. When supplied, `per_stages_converted` is returned inside `deals_summary` inside `additional_data` which contains the currency-converted total amounts in the given currency per each stage. You may also set this parameter to `default_currency` in which case users default currency is used. Only works when `get_summary` parameter flag is enabled.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get deals movements in pipeline

![Copy link]()

Returns statistics for deals movements for the given time period.

API v1

##### Cost

40

###### Request

GET

/api/v1/pipelines/{id}/movement\_statistics

###### Path parameters

id

integer

required

The ID of the pipeline

###### Query parameters

start\_date

string

required

The start of the period. Date in format of YYYY-MM-DD.

Format

date

end\_date

string

required

The end of the period. Date in format of YYYY-MM-DD.

Format

date

user\_id

integer

The ID of the user who's pipeline statistics to fetch. If omitted, the authorized user will be used.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a new pipeline

![Copy link]()

Adds a new pipeline.

API v2

##### Cost

5

###### Request

POST

/api/v2/pipelines

###### Body parameters

application/json

name

string

required

The name of the pipeline

is\_deal\_probability\_enabled

boolean

Whether deal probability is disabled or enabled for this pipeline

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a pipeline

![Copy link]()

Updates the properties of a pipeline.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/pipelines/{id}

###### Path parameters

id

integer

required

The ID of the pipeline

###### Body parameters

application/json

name

string

The name of the pipeline

is\_deal\_probability\_enabled

boolean

Whether deal probability is disabled or enabled for this pipeline

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a pipeline

![Copy link]()

Marks a pipeline as deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/pipelines/{id}

###### Path parameters

id

integer

required

The ID of the pipeline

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