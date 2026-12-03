<!-- source: https://developers.pipedrive.com/docs/api/v1/Leads | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Leads are potential deals stored in the Leads Inbox. View details on: ✓ GET, PATCH, POST, DELETE Requests, ✓ Endpoint Query/Path Parameters, ✓ Responses ✓ and More."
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

[Get all leads GET /api/v1/leads](#getLeads)

[Get one lead GET /api/v1/leads/{id}](#getLead)

[Get Lead conversion status GET /api/v2/leads/{id}/convert/status/{conversion\_id}](#getLeadConversionStatus)

[List permitted users GET /api/v1/leads/{id}/permittedUsers](#getLeadUsers)

[Get all archived leads GET /api/v1/leads/archived](#getArchivedLeads)

[Search leads GET /api/v2/leads/search](#searchLeads)

[Add a lead POST /api/v1/leads](#addLead)

[Convert a lead to a deal POST /api/v2/leads/{id}/convert/deal](#convertLeadToDeal)

[Update a lead PATCH /api/v1/leads/{id}](#updateLead)

[Delete a lead DELETE /api/v1/leads/{id}](#deleteLead)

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

## Leads

Run in Postman

Leads are potential deals stored in Leads Inbox before they are archived or converted to a deal. Each lead needs to be named (using the `title` field) and be linked to a person or an organization. In addition to that, a lead can contain most of the fields a deal can (such as `value` or `expected_close_date`).

#### Get all leads

![Copy link]()

Returns multiple not archived leads. Leads are sorted by the time they were created, from oldest to newest. Pagination can be controlled using `limit` and `start` query parameters. If a lead contains custom fields, the fields' values will be included in the response in the same format as with the `Deals` endpoints. If a custom field's value hasn't been set for the lead, it won't appear in the response. Please note that leads do not have a separate set of custom fields, instead they inherit the custom fields' structure from deals.

API v1

##### Cost

20

###### Request

GET

/api/v1/leads

###### Query parameters

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned.

start

integer

For pagination, the position that represents the first result for the page

owner\_id

integer

If supplied, only leads matching the given user will be returned. However, `filter_id` takes precedence over `owner_id` when supplied.

person\_id

integer

If supplied, only leads matching the given person will be returned. However, `filter_id` takes precedence over `person_id` when supplied.

organization\_id

integer

If supplied, only leads matching the given organization will be returned. However, `filter_id` takes precedence over `organization_id` when supplied.

filter\_id

integer

The ID of the filter to use

updated\_since

string

If set, only leads with an `update_time` later than or equal to this time are returned. In ISO 8601 format, e.g. 2025-01-01T10:20:00Z.

sort

string

The field names and sorting mode separated by a comma (`field_name_1 ASC`, `field_name_2 DESC`). Only first-level field keys are supported (no nested keys). Supported fields: id, title, owner\_id, creator\_id, label\_ids, value, source\_name, was\_seen, expected\_close\_date, next\_activity\_id, add\_time, update\_time, visible\_to, and custom fields.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get one lead

![Copy link]()

Returns details of a specific lead. If a lead contains custom fields, the fields' values will be included in the response in the same format as with the `Deals` endpoints. If a custom field's value hasn't been set for the lead, it won't appear in the response. Please note that leads do not have a separate set of custom fields, instead they inherit the custom fields’ structure from deals.

API v1

##### Cost

2

###### Request

GET

/api/v1/leads/{id}

###### Path parameters

id

string

required

The ID of the lead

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

#### Get Lead conversion status

![Copy link]()

Returns data about the conversion. Status is always present and its value (not\_started, running, completed, failed, rejected) represents the current state of the conversion. Deal ID is only present if the conversion was successfully finished. This data is only temporary and removed after a few days.

API v2

##### Cost

1

###### Request

GET

/api/v2/leads/{id}/convert/status/{conversion\_id}

###### Path parameters

id

string

required

The ID of a lead

Format

uuid

conversion\_id

string

required

The ID of the conversion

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
  - "additional\_data":null

#### List permitted users

![Copy link]()

Lists the users permitted to access a lead.

API v1

##### Cost

10

###### Request

GET

/api/v1/leads/{id}/permittedUsers

###### Path parameters

id

string

required

The ID of the lead

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get all archived leads

![Copy link]()

Returns multiple archived leads. Leads are sorted by the time they were created, from oldest to newest. Pagination can be controlled using `limit` and `start` query parameters. If a lead contains custom fields, the fields' values will be included in the response in the same format as with the `Deals` endpoints. If a custom field's value hasn't been set for the lead, it won't appear in the response. Please note that leads do not have a separate set of custom fields, instead they inherit the custom fields' structure from deals.

API v1

##### Cost

40

###### Request

GET

/api/v1/leads/archived

###### Query parameters

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned.

start

integer

For pagination, the position that represents the first result for the page

owner\_id

integer

If supplied, only leads matching the given user will be returned. However, `filter_id` takes precedence over `owner_id` when supplied.

person\_id

integer

If supplied, only leads matching the given person will be returned. However, `filter_id` takes precedence over `person_id` when supplied.

organization\_id

integer

If supplied, only leads matching the given organization will be returned. However, `filter_id` takes precedence over `organization_id` when supplied.

filter\_id

integer

The ID of the filter to use

sort

string

The field names and sorting mode separated by a comma (`field_name_1 ASC`, `field_name_2 DESC`). Only first-level field keys are supported (no nested keys).

Values

id

title

owner\_id

creator\_id

was\_seen

expected\_close\_date

next\_activity\_id

add\_time

update\_time

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Search leads

![Copy link]()

Searches all leads by title, notes and/or custom fields. This endpoint is a wrapper of [/v1/itemSearch](https://developers.pipedrive.com/docs/api/v1/ItemSearch#searchItem) with a narrower OAuth scope. Found leads can be filtered by the person ID and the organization ID.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

20

###### Request

GET

/api/v2/leads/search

###### Query parameters

term

string

required

The search term to look for. Minimum 2 characters (or 1 if using `exact_match`). Please note that the search term has to be URL encoded.

fields

array

A comma-separated string array. The fields to perform the search from. Defaults to all of them.

Values

custom\_fields

notes

title

exact\_match

boolean

When enabled, only full exact matches against the given term are returned. It is **not** case sensitive.

person\_id

integer

Will filter leads by the provided person ID. The upper limit of found leads associated with the person is 2000.

organization\_id

integer

Will filter leads by the provided organization ID. The upper limit of found leads associated with the organization is 2000.

include\_fields

array

Supports including optional fields in the results which are not provided by default

Values

lead.was\_seen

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

#### Add a lead

![Copy link]()

Creates a lead. A lead always has to be linked to a person or an organization or both. All leads created through the Pipedrive API will have a lead source and origin set to `API`. Here's the tutorial for [adding a lead](https://pipedrive.readme.io/docs/adding-a-lead). If a lead contains custom fields, the fields' values will be included in the response in the same format as with the `Deals` endpoints. If a custom field's value hasn't been set for the lead, it won't appear in the response. Please note that leads do not have a separate set of custom fields, instead they inherit the custom fields' structure from deals. See an example given in the [updating custom fields' values tutorial](https://pipedrive.readme.io/docs/updating-custom-field-value).

API v1

##### Cost

10

###### Request

POST

/api/v1/leads

###### Body parameters

application/json

title

string

required

The name of the lead

owner\_id

integer

The ID of the user which will be the owner of the created lead. If not provided, the user making the request will be used.

label\_ids

array

The IDs of the lead labels which will be associated with the lead

person\_id

integer

The ID of a person which this lead will be linked to. If the person does not exist yet, it needs to be created first. This property is required unless `organization_id` is specified.

organization\_id

integer

The ID of an organization which this lead will be linked to. If the organization does not exist yet, it needs to be created first. This property is required unless `person_id` is specified.

value

object

The potential value of the lead represented by a JSON object: `{ "amount": 200, "currency": "EUR" }`. Both amount and currency are required.

amount

number

required

currency

string

required

expected\_close\_date

string

The date of when the deal which will be created from the lead is expected to be closed. In ISO 8601 format: YYYY-MM-DD.

Format

date

visible\_to

string

The visibility of the lead. If omitted, the visibility will be set to the default visibility setting of this item type for the authorized user. Read more about visibility groups [here](https://support.pipedrive.com/en/article/visibility-groups).

#### Light / Growth and Professional plans

| Value | Description |
| --- | --- |
| `1` | Owner & followers |
| `3` | Entire company |

#### Premium / Ultimate plan

| Value | Description |
| --- | --- |
| `1` | Owner only |
| `3` | Owner's visibility group |
| `5` | Owner's visibility group and sub-groups |
| `7` | Entire company |

Values

1

3

5

7

was\_seen

boolean

A flag indicating whether the lead was seen by someone in the Pipedrive UI

origin\_id

string

The optional ID to further distinguish the origin of the lead - e.g. Which API integration created this lead. If omitted, `origin_id` will be set to null.

channel

integer

The ID of Marketing channel this lead was created from. Provided value must be one of the channels configured for your company. You can fetch allowed values with [GET /v1/dealFields](https://developers.pipedrive.com/docs/api/v1/DealFields#getDealField). If omitted, channel will be set to null.

channel\_id

string

The optional ID to further distinguish the Marketing channel. If omitted, `channel_id` will be set to null.

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Convert a lead to a deal

![Copy link]()

Initiates a conversion of a lead to a deal. The return value is an ID of a job that was assigned to perform the conversion. Related entities (notes, files, emails, activities, ...) are transferred during the process to the target entity. If the conversion is successful, the lead is marked as deleted. To retrieve the created entity ID and the result of the conversion, call the [/api/v2/leads/{lead\_id}/convert/status/{conversion\_id}](https://developers.pipedrive.com/docs/api/v1/Leads#getLeadConversionStatus) endpoint.

API v2

##### Cost

40

###### Request

POST

/api/v2/leads/{id}/convert/deal

###### Path parameters

id

string

required

The ID of the lead to convert

Format

uuid

###### Body parameters

application/json

stage\_id

integer

The ID of a stage the created deal will be added to. Please note that a pipeline will be assigned automatically based on the `stage_id`. If omitted, the deal will be placed in the first stage of the default pipeline.

pipeline\_id

integer

The ID of a pipeline the created deal will be added to. By default, the deal will be added to the first stage of the specified pipeline. Please note that `pipeline_id` and `stage_id` should not be used together as `pipeline_id` will be ignored.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Update a lead

![Copy link]()

Updates one or more properties of a lead. Only properties included in the request will be updated. Send `null` to unset a property (applicable for example for `value`, `person_id` or `organization_id`). If a lead contains custom fields, the fields' values will be included in the response in the same format as with the `Deals` endpoints. If a custom field's value hasn't been set for the lead, it won't appear in the response. Please note that leads do not have a separate set of custom fields, instead they inherit the custom fields’ structure from deals. See an example given in the [updating custom fields’ values tutorial](https://pipedrive.readme.io/docs/updating-custom-field-value).

API v1

##### Cost

10

###### Request

PATCH

/api/v1/leads/{id}

###### Path parameters

id

string

required

The ID of the lead

Format

uuid

###### Body parameters

application/json

title

string

The name of the lead

owner\_id

integer

The ID of the user which will be the owner of the created lead. If not provided, the user making the request will be used.

label\_ids

array

The IDs of the lead labels which will be associated with the lead

person\_id

integer

The ID of a person which this lead will be linked to. If the person does not exist yet, it needs to be created first. A lead always has to be linked to a person or organization or both.

organization\_id

integer

The ID of an organization which this lead will be linked to. If the organization does not exist yet, it needs to be created first. A lead always has to be linked to a person or organization or both.

is\_archived

boolean

A flag indicating whether the lead is archived or not

archive\_reason

string

The reason for archiving the lead. Can only be provided when `is_archived` is being set to `true` in the same request, or when updating a lead that's already archived — providing it otherwise will return a 400 error. Automatically cleared when the lead is unarchived. If archiving with a reason is required for your company, archiving a lead without providing one will also return a 400 error.

value

object

The potential value of the lead represented by a JSON object: `{ "amount": 200, "currency": "EUR" }`. Both amount and currency are required.

amount

number

required

currency

string

required

expected\_close\_date

string

The date of when the deal which will be created from the lead is expected to be closed. In ISO 8601 format: YYYY-MM-DD.

Format

date

visible\_to

string

The visibility of the lead. If omitted, the visibility will be set to the default visibility setting of this item type for the authorized user. Read more about visibility groups [here](https://support.pipedrive.com/en/article/visibility-groups).

#### Light / Growth and Professional plans

| Value | Description |
| --- | --- |
| `1` | Owner & followers |
| `3` | Entire company |

#### Premium / Ultimate plan

| Value | Description |
| --- | --- |
| `1` | Owner only |
| `3` | Owner's visibility group |
| `5` | Owner's visibility group and sub-groups |
| `7` | Entire company |

Values

1

3

5

7

was\_seen

boolean

A flag indicating whether the lead was seen by someone in the Pipedrive UI

channel

integer

The ID of Marketing channel this lead was created from. Provided value must be one of the channels configured for your company which you can fetch with [GET /v1/dealFields](https://developers.pipedrive.com/docs/api/v1/DealFields#getDealField).

channel\_id

string

The optional ID to further distinguish the Marketing channel.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a lead

![Copy link]()

Deletes a specific lead.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/leads/{id}

###### Path parameters

id

string

required

The ID of the lead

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

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.