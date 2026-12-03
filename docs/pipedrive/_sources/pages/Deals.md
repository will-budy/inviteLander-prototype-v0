<!-- source: https://developers.pipedrive.com/docs/api/v1/Deals | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Deals represent ongoing, lost or won sales. View details for: ✓ GET Requests, ✓ Query and id Deals Path Parameters, ✓ Responses ✓and More."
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

[Get all deals GET /api/v2/deals](#getDeals)

[Get details of a deal GET /api/v2/deals/{id}](#getDeal)

[List updates about deal field values GET /api/v1/deals/{id}/changelog](#getDealChangelog)

[Get Deal conversion status GET /api/v2/deals/{id}/convert/status/{conversion\_id}](#getDealConversionStatus)

[List discounts added to a deal GET /api/v2/deals/{id}/discounts](#getAdditionalDiscounts)

[List files attached to a deal GET /api/v1/deals/{id}/files](#getDealFiles)

[List updates about a deal GET /api/v1/deals/{id}/flow](#getDealUpdates)

[List followers of a deal GET /api/v2/deals/{id}/followers](#getDealFollowers)

[List followers changelog of a deal GET /api/v2/deals/{id}/followers/changelog](#getDealFollowersChangelog)

[List mail messages associated with a deal GET /api/v1/deals/{id}/mailMessages](#getDealMailMessages)

[List participants of a deal GET /api/v1/deals/{id}/participants](#getDealParticipants)

[List updates about participants of a deal GET /api/v1/deals/{id}/participantsChangelog](#getDealParticipantsChangelog)

[List permitted users GET /api/v1/deals/{id}/permittedUsers](#getDealUsers)

[Get all archived deals GET /api/v2/deals/archived](#getArchivedDeals)

[Search deals GET /api/v2/deals/search](#searchDeals)

[Get deals summary GET /api/v1/deals/summary](#getDealsSummary)

[Get archived deals summary GET /api/v1/deals/summary/archived](#getArchivedDealsSummary)

[Get deals timeline GET /api/v1/deals/timeline](#getDealsTimeline)

[Get archived deals timeline GET /api/v1/deals/timeline/archived](#getArchivedDealsTimeline)

[Add a new deal POST /api/v2/deals](#addDeal)

[Convert a deal to a lead POST /api/v2/deals/{id}/convert/lead](#convertDealToLead)

[Add a discount to a deal POST /api/v2/deals/{id}/discounts](#postAdditionalDiscount)

[Duplicate deal POST /api/v1/deals/{id}/duplicate](#duplicateDeal)

[Add a follower to a deal POST /api/v2/deals/{id}/followers](#addDealFollower)

[Add a participant to a deal POST /api/v1/deals/{id}/participants](#addDealParticipant)

[Merge two deals PUT /api/v1/deals/{id}/merge](#mergeDeals)

[Update a deal PATCH /api/v2/deals/{id}](#updateDeal)

[Update a discount added to a deal PATCH /api/v2/deals/{id}/discounts/{discount\_id}](#updateAdditionalDiscount)

[Delete a deal DELETE /api/v2/deals/{id}](#deleteDeal)

[Delete a discount from a deal DELETE /api/v2/deals/{id}/discounts/{discount\_id}](#deleteAdditionalDiscount)

[Delete a follower from a deal DELETE /api/v2/deals/{id}/followers/{follower\_id}](#deleteDealFollower)

[Delete a participant from a deal DELETE /api/v1/deals/{id}/participants/{deal\_participant\_id}](#deleteDealParticipant)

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

## Deals

Run in Postman

Deals represent ongoing, lost or won sales to an organization or to a person. Each deal has a monetary value and must be placed in a stage. Deals can be owned by a user, and followed by one or many users. Each deal consists of standard data fields but can also contain a number of custom fields. The custom fields can be recognized by long hashes as keys. These hashes can be mapped against `DealField.key`. The corresponding label for each such custom field can be obtained from `DealField.name`.

#### Get all deals

![Copy link]()

Returns data about all not archived deals.

API v2

##### Cost

10

###### Request

GET

/api/v2/deals

###### Query parameters

filter\_id

integer

If supplied, only deals matching the specified filter are returned

ids

array

Optional comma separated array of up to 100 entity ids to fetch. If filter\_id is provided, this is ignored. If any of the requested entities do not exist or are not visible, they are not included in the response.

owner\_id

integer

If supplied, only deals owned by the specified user are returned. If filter\_id is provided, this is ignored.

person\_id

integer

If supplied, only deals linked to the specified person are returned. If filter\_id is provided, this is ignored.

org\_id

integer

If supplied, only deals linked to the specified organization are returned. If filter\_id is provided, this is ignored.

pipeline\_id

integer

If supplied, only deals in the specified pipeline are returned. If filter\_id is provided, this is ignored.

stage\_id

integer

If supplied, only deals in the specified stage are returned. If filter\_id is provided, this is ignored.

status

array

Only fetch deals with a specific status. If omitted, all not deleted deals are returned. If set to deleted, deals that have been deleted up to 30 days ago will be included. Multiple statuses can be included as a comma separated array. If filter\_id is provided, this is ignored.

Values

open

won

lost

deleted

updated\_since

string

If set, only deals with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

updated\_until

string

If set, only deals with an `update_time` earlier than this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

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

include\_fields

array

Optional comma separated string array of additional fields to include

Values

next\_activity\_id

last\_activity\_id

first\_won\_time

products\_count

files\_count

notes\_count

followers\_count

email\_messages\_count

activities\_count

done\_activities\_count

undone\_activities\_count

participants\_count

last\_incoming\_mail\_time

last\_outgoing\_mail\_time

smart\_bcc\_email

source\_lead\_id

custom\_fields

array

Optional comma separated string array of custom fields keys to include. If you are only interested in a particular set of custom fields, please use this parameter for faster results and smaller response.  
A maximum of 15 keys is allowed.

include\_option\_labels

boolean

When provided with a 'true' value, single option and multiple option custom fields values contain objects in the form of '{ id: number, label: string }' instead of plain id

include\_labels

boolean

When provided with 'true' value, response will include an array of label objects in the form of '{ id: number, label: string }'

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

#### Get details of a deal

![Copy link]()

Returns the details of a specific deal.

API v2

##### Cost

1

###### Request

GET

/api/v2/deals/{id}

###### Path parameters

id

integer

required

The ID of the deal

###### Query parameters

include\_fields

array

Optional comma separated string array of additional fields to include

Values

next\_activity\_id

last\_activity\_id

first\_won\_time

products\_count

files\_count

notes\_count

followers\_count

email\_messages\_count

activities\_count

done\_activities\_count

undone\_activities\_count

participants\_count

last\_incoming\_mail\_time

last\_outgoing\_mail\_time

smart\_bcc\_email

source\_lead\_id

custom\_fields

array

Optional comma separated string array of custom fields keys to include. If you are only interested in a particular set of custom fields, please use this parameter for faster results and smaller response.  
A maximum of 15 keys is allowed.

include\_option\_labels

boolean

When provided with a 'true' value, single option and multiple option custom fields values contain objects in the form of '{ id: number, label: string }' instead of plain id

include\_labels

boolean

When provided with 'true' value, response will include an array of label objects in the form of '{ id: number, label: string }'

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### List updates about deal field values

![Copy link]()

Lists updates about field values of a deal.

API v1

##### Cost

20

###### Request

GET

/api/v1/deals/{id}/changelog

###### Path parameters

id

integer

required

The ID of the deal

###### Query parameters

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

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

#### Get Deal conversion status

![Copy link]()

Returns information about the conversion. Status is always present and its value (not\_started, running, completed, failed, rejected) represents the current state of the conversion. Lead ID is only present if the conversion was successfully finished. This data is only temporary and removed after a few days.

API v2

##### Cost

1

###### Request

GET

/api/v2/deals/{id}/convert/status/{conversion\_id}

###### Path parameters

id

integer

required

The ID of a deal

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

#### List discounts added to a deal

![Copy link]()

Lists discounts attached to a deal.

API v2

##### Cost

10

###### Request

GET

/api/v2/deals/{id}/discounts

###### Path parameters

id

integer

required

The ID of the deal

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### List files attached to a deal

![Copy link]()

Lists files associated with a deal.

API v1

##### Cost

20

###### Request

GET

/api/v1/deals/{id}/files

###### Path parameters

id

integer

required

The ID of the deal

###### Query parameters

start

integer

Pagination start

Default

0

limit

integer

Items shown per page. Please note that a maximum value of 100 is allowed.

sort

string

Supported fields: `id`, `update_time`

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### List updates about a deal

![Copy link]()

Lists updates about a deal.

API v1

##### Cost

40

###### Request

GET

/api/v1/deals/{id}/flow

###### Path parameters

id

integer

required

The ID of the deal

###### Query parameters

start

integer

Pagination start

Default

0

limit

integer

Items shown per page

all\_changes

string

Whether to show custom field updates or not. 1 = Include custom field changes. If omitted returns changes without custom field updates.

items

array

A comma-separated string for filtering out item specific updates. (Possible values - call, activity, plannedActivity, change, note, deal, file, dealChange, personChange, organizationChange, follower, dealFollower, personFollower, organizationFollower, participant, comment, mailMessage, mailMessageWithAttachment, invoice, document, marketing\_campaign\_stat, marketing\_status\_change, email\_tracking\_preference\_change).

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }
  - ▶"related\_objects":{ ... }

#### List followers of a deal

![Copy link]()

Lists users who are following the deal.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/deals/{id}/followers

###### Path parameters

id

integer

required

The ID of the deal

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

#### List followers changelog of a deal

![Copy link]()

Lists changelogs about users have followed the deal.

API v2

##### Cost

10

###### Request

GET

/api/v2/deals/{id}/followers/changelog

###### Path parameters

id

integer

required

The ID of the deal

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

#### List mail messages associated with a deal

![Copy link]()

Lists mail messages associated with a deal.

API v1

##### Cost

20

###### Request

GET

/api/v1/deals/{id}/mailMessages

###### Path parameters

id

integer

required

The ID of the deal

###### Query parameters

start

integer

Pagination start

Default

0

limit

integer

Items shown per page

include\_body

number

Whether to include the mail message body content in the response. `0` = Don't include, `1` = Include.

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
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### List participants of a deal

![Copy link]()

Lists the participants associated with a deal.  
If a company uses the [Campaigns product](https://pipedrive.readme.io/docs/campaigns-in-pipedrive-api), then this endpoint will also return the `marketing_status` field.

API v1

##### Cost

10

###### Request

GET

/api/v1/deals/{id}/participants

###### Path parameters

id

integer

required

The ID of the deal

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
  - ▶"related\_objects":{ ... }

#### List updates about participants of a deal

![Copy link]()

List updates about participants of a deal. This is a cursor-paginated endpoint. For more information, please refer to our documentation on [pagination](https://pipedrive.readme.io/docs/core-api-concepts-pagination).

API v1

##### Cost

10

###### Request

GET

/api/v1/deals/{id}/participantsChangelog

###### Path parameters

id

integer

required

The ID of the deal

###### Query parameters

limit

integer

Items shown per page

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

#### List permitted users

![Copy link]()

Lists the users permitted to access a deal.

API v1

##### Cost

10

###### Request

GET

/api/v1/deals/{id}/permittedUsers

###### Path parameters

id

integer

required

The ID of the deal

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get all archived deals

![Copy link]()

Returns data about all archived deals.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

20

###### Request

GET

/api/v2/deals/archived

###### Query parameters

filter\_id

integer

If supplied, only deals matching the specified filter are returned

ids

array

Optional comma separated array of up to 100 entity ids to fetch. If filter\_id is provided, this is ignored. If any of the requested entities do not exist or are not visible, they are not included in the response.

owner\_id

integer

If supplied, only deals owned by the specified user are returned. If filter\_id is provided, this is ignored.

person\_id

integer

If supplied, only deals linked to the specified person are returned. If filter\_id is provided, this is ignored.

org\_id

integer

If supplied, only deals linked to the specified organization are returned. If filter\_id is provided, this is ignored.

pipeline\_id

integer

If supplied, only deals in the specified pipeline are returned. If filter\_id is provided, this is ignored.

stage\_id

integer

If supplied, only deals in the specified stage are returned. If filter\_id is provided, this is ignored.

status

array

Only fetch deals with a specific status. If omitted, all not deleted deals are returned. If set to deleted, deals that have been deleted up to 30 days ago will be included. Multiple statuses can be included as a comma separated array. If filter\_id is provided, this is ignored.

Values

open

won

lost

deleted

updated\_since

string

If set, only deals with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

updated\_until

string

If set, only deals with an `update_time` earlier than this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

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

include\_fields

array

Optional comma separated string array of additional fields to include

Values

next\_activity\_id

last\_activity\_id

first\_won\_time

products\_count

files\_count

notes\_count

followers\_count

email\_messages\_count

activities\_count

done\_activities\_count

undone\_activities\_count

participants\_count

last\_incoming\_mail\_time

last\_outgoing\_mail\_time

smart\_bcc\_email

source\_lead\_id

custom\_fields

array

Optional comma separated string array of custom fields keys to include. If you are only interested in a particular set of custom fields, please use this parameter for faster results and smaller response.  
A maximum of 15 keys is allowed.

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

#### Search deals

![Copy link]()

Searches all deals by title, notes and/or custom fields. This endpoint is a wrapper of [/v1/itemSearch](https://developers.pipedrive.com/docs/api/v1/ItemSearch#searchItem) with a narrower OAuth scope. Found deals can be filtered by the person ID and the organization ID.

API v2

##### Cost

20

###### Request

GET

/api/v2/deals/search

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

exact\_match

boolean

When enabled, only full exact matches against the given term are returned. It is **not** case sensitive.

person\_id

integer

Will filter deals by the provided person ID. The upper limit of found deals associated with the person is 2000.

organization\_id

integer

Will filter deals by the provided organization ID. The upper limit of found deals associated with the organization is 2000.

status

string

Will filter deals by the provided specific status. open = Open, won = Won, lost = Lost. The upper limit of found deals associated with the status is 2000.

Values

open

won

lost

include\_fields

array

Supports including optional fields in the results which are not provided by default

Values

deal.cc\_email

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

#### Get deals summary

![Copy link]()

Returns a summary of all not archived deals.

API v1

##### Cost

40

###### Request

GET

/api/v1/deals/summary

###### Query parameters

status

string

Only fetch deals with a specific status. open = Open, won = Won, lost = Lost.

Values

open

won

lost

filter\_id

integer

`user_id` will not be considered. Only deals matching the given filter will be returned.

user\_id

integer

Only deals matching the given user will be returned. `user_id` will not be considered if you use `filter_id`.

pipeline\_id

integer

Only deals within the given pipeline will be returned

stage\_id

integer

Only deals within the given stage will be returned

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get archived deals summary

![Copy link]()

Returns a summary of all archived deals.

Deprecated endpoint

##### Cost

80

###### Request

GET

/api/v1/deals/summary/archived

###### Query parameters

status

string

Only fetch deals with a specific status. open = Open, won = Won, lost = Lost.

Values

open

won

lost

filter\_id

integer

`user_id` will not be considered. Only deals matching the given filter will be returned.

user\_id

integer

Only deals matching the given user will be returned. `user_id` will not be considered if you use `filter_id`.

pipeline\_id

integer

Only deals within the given pipeline will be returned

stage\_id

integer

Only deals within the given stage will be returned

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get deals timeline

![Copy link]()

Returns not archived open and won deals, grouped by a defined interval of time set in a date-type dealField (`field_key`) — e.g. when month is the chosen interval, and 3 months are asked starting from January 1st, 2012, deals are returned grouped into 3 groups — January, February and March — based on the value of the given `field_key`.

API v1

##### Cost

20

###### Request

GET

/api/v1/deals/timeline

###### Query parameters

start\_date

string

required

The date when the first interval starts. Format: YYYY-MM-DD.

Format

date

interval

string

required

The type of the interval

| Value | Description |
| --- | --- |
| `day` | Day |
| `week` | A full week (7 days) starting from `start_date` |
| `month` | A full month (depending on the number of days in given month) starting from `start_date` |
| `quarter` | A full quarter (3 months) starting from `start_date` |

Values

day

week

month

quarter

amount

integer

required

The number of given intervals, starting from `start_date`, to fetch. E.g. 3 (months).

field\_key

string

required

The date field key which deals will be retrieved from

user\_id

integer

If supplied, only deals matching the given user will be returned

pipeline\_id

integer

If supplied, only deals matching the given pipeline will be returned

filter\_id

integer

If supplied, only deals matching the given filter will be returned

exclude\_deals

number

Whether to exclude deals list (1) or not (0). Note that when deals are excluded, the timeline summary (counts and values) is still returned.

Values

0

1

totals\_convert\_currency

string

The 3-letter currency code of any of the supported currencies. When supplied, `totals_converted` is returned per each interval which contains the currency-converted total amounts in the given currency. You may also set this parameter to `default_currency` in which case the user's default currency is used.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get archived deals timeline

![Copy link]()

Returns archived open and won deals, grouped by a defined interval of time set in a date-type dealField (`field_key`) — e.g. when month is the chosen interval, and 3 months are asked starting from January 1st, 2012, deals are returned grouped into 3 groups — January, February and March — based on the value of the given `field_key`.

Deprecated endpoint

##### Cost

40

###### Request

GET

/api/v1/deals/timeline/archived

###### Query parameters

start\_date

string

required

The date when the first interval starts. Format: YYYY-MM-DD.

Format

date

interval

string

required

The type of the interval

| Value | Description |
| --- | --- |
| `day` | Day |
| `week` | A full week (7 days) starting from `start_date` |
| `month` | A full month (depending on the number of days in given month) starting from `start_date` |
| `quarter` | A full quarter (3 months) starting from `start_date` |

Values

day

week

month

quarter

amount

integer

required

The number of given intervals, starting from `start_date`, to fetch. E.g. 3 (months).

field\_key

string

required

The date field key which deals will be retrieved from

user\_id

integer

If supplied, only deals matching the given user will be returned

pipeline\_id

integer

If supplied, only deals matching the given pipeline will be returned

filter\_id

integer

If supplied, only deals matching the given filter will be returned

exclude\_deals

number

Whether to exclude deals list (1) or not (0). Note that when deals are excluded, the timeline summary (counts and values) is still returned.

Values

0

1

totals\_convert\_currency

string

The 3-letter currency code of any of the supported currencies. When supplied, `totals_converted` is returned per each interval which contains the currency-converted total amounts in the given currency. You may also set this parameter to `default_currency` in which case the user's default currency is used.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a new deal

![Copy link]()

Adds a new deal.

API v2

##### Cost

5

###### Request

POST

/api/v2/deals

###### Body parameters

application/json

title

string

required

The title of the deal

owner\_id

integer

The ID of the user who owns the deal

person\_id

integer

The ID of the person linked to the deal

org\_id

integer

The ID of the organization linked to the deal

pipeline\_id

integer

The ID of the pipeline associated with the deal

stage\_id

integer

The ID of the deal stage

value

number

The value of the deal

currency

string

The currency associated with the deal

is\_archived

boolean

Whether the deal is archived or not

archive\_time

string

The optional date and time of archiving the deal in UTC. Format: YYYY-MM-DD HH:MM:SS. If omitted and `is_archived` is true, it will be set to the current date and time.

status

string

The status of the deal

probability

integer

The success probability percentage of the deal

lost\_reason

string

The reason for losing the deal. Can only be set if deal status is lost.

visible\_to

integer

The visibility of the deal

close\_time

string

The date and time of closing the deal. Can only be set if deal status is won or lost.

won\_time

string

The date and time of changing the deal status as won. Can only be set if deal status is won.

lost\_time

string

The date and time of changing the deal status as lost. Can only be set if deal status is lost.

expected\_close\_date

string

The expected close date of the deal

Format

date

label\_ids

array

The IDs of labels assigned to the deal

channel

integer

The ID of Marketing channel this deal was created from. Provided value must be one of the channels configured for your company. You can fetch allowed values with [GET /v1/dealFields](https://developers.pipedrive.com/docs/api/v1/DealFields#getDealField).

channel\_id

string

The optional ID to further distinguish the Marketing channel.

origin\_id

string

The optional ID to further distinguish the origin of the deal - e.g. Which API integration created this deal. If omitted, `origin_id` will be set to null.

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

#### Convert a deal to a lead

![Copy link]()

Initiates a conversion of a deal to a lead. The return value is an ID of a job that was assigned to perform the conversion. Related entities (notes, files, emails, activities, ...) are transferred during the process to the target entity. There are exceptions for entities like invoices or history that are not transferred and remain linked to the original deal. If the conversion is successful, the deal is marked as deleted. To retrieve the created entity ID and the result of the conversion, call the [/api/v2/deals/{deal\_id}/convert/status/{conversion\_id}](https://developers.pipedrive.com/docs/api/v1/Deals#getDealConversionStatus) endpoint.

API v2

##### Cost

40

###### Request

POST

/api/v2/deals/{id}/convert/lead

###### Path parameters

id

integer

required

The ID of the deal to convert

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - "additional\_data":null

#### Add a discount to a deal

![Copy link]()

Adds a discount to a deal, changing the deal value if the deal has one-time products attached.

API v2

##### Cost

5

###### Request

POST

/api/v2/deals/{id}/discounts

###### Path parameters

id

integer

required

The ID of the deal

###### Body parameters

application/json

description

string

required

The name of the discount.

amount

number

required

The discount amount. Must be a positive number (excluding 0).

type

string

required

Determines whether the discount is applied as a percentage or a fixed amount.

Values

percentage

amount

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Duplicate deal

![Copy link]()

Duplicates a deal.

API v1

##### Cost

10

###### Request

POST

/api/v1/deals/{id}/duplicate

###### Path parameters

id

integer

required

The ID of the deal

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a follower to a deal

![Copy link]()

Adds a user as a follower to the deal.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

POST

/api/v2/deals/{id}/followers

###### Path parameters

id

integer

required

The ID of the deal

###### Body parameters

application/json

user\_id

integer

required

The ID of the user to add as a follower

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a participant to a deal

![Copy link]()

Adds a participant to a deal.

API v1

##### Cost

10

###### Request

POST

/api/v1/deals/{id}/participants

###### Path parameters

id

integer

required

The ID of the deal

###### Body parameters

application/json

person\_id

integer

required

The ID of the person

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - ▶"related\_objects":{ ... }

#### Merge two deals

![Copy link]()

Merges a deal with another deal. For more information, see the tutorial for [merging two deals](https://pipedrive.readme.io/docs/merging-two-deals).

API v1

##### Cost

40

###### Request

PUT

/api/v1/deals/{id}/merge

###### Path parameters

id

integer

required

The ID of the deal

###### Body parameters

application/json

merge\_with\_id

integer

required

The ID of the deal that the deal will be merged with

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a deal

![Copy link]()

Updates the properties of a deal.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/deals/{id}

###### Path parameters

id

integer

required

The ID of the deal

###### Body parameters

application/json

title

string

The title of the deal

owner\_id

integer

The ID of the user who owns the deal

person\_id

integer

The ID of the person linked to the deal

org\_id

integer

The ID of the organization linked to the deal

pipeline\_id

integer

The ID of the pipeline associated with the deal

stage\_id

integer

The ID of the deal stage

value

number

The value of the deal

currency

string

The currency associated with the deal

is\_deleted

boolean

Only used to restore a previously deleted deal. The only accepted value is `false`; omit the field otherwise.

is\_archived

boolean

Whether the deal is archived or not

archive\_time

string

The optional date and time of archiving the deal in UTC. Format: YYYY-MM-DD HH:MM:SS. If omitted and `is_archived` is true, it will be set to the current date and time.

status

string

The status of the deal

probability

integer

The success probability percentage of the deal

lost\_reason

string

The reason for losing the deal. Can only be set if deal status is lost.

visible\_to

integer

The visibility of the deal

close\_time

string

The date and time of closing the deal. Can only be set if deal status is won or lost.

won\_time

string

The date and time of changing the deal status as won. Can only be set if deal status is won.

lost\_time

string

The date and time of changing the deal status as lost. Can only be set if deal status is lost.

expected\_close\_date

string

The expected close date of the deal

Format

date

label\_ids

array

The IDs of labels assigned to the deal

channel

integer

The ID of Marketing channel this deal was created from. Provided value must be one of the channels configured for your company. You can fetch allowed values with [GET /v1/dealFields](https://developers.pipedrive.com/docs/api/v1/DealFields#getDealField).

channel\_id

string

The optional ID to further distinguish the Marketing channel.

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

#### Update a discount added to a deal

![Copy link]()

Edits a discount added to a deal, changing the deal value if the deal has one-time products attached.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/deals/{id}/discounts/{discount\_id}

###### Path parameters

id

integer

required

The ID of the deal

discount\_id

string

required

The ID of the discount

Format

uuid

###### Body parameters

application/json

description

string

The name of the discount.

amount

number

The discount amount. Must be a positive number (excluding 0).

type

string

Determines whether the discount is applied as a percentage or a fixed amount.

Values

percentage

amount

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a deal

![Copy link]()

Marks a deal as deleted. After 30 days, the deal will be permanently deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/deals/{id}

###### Path parameters

id

integer

required

The ID of the deal

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a discount from a deal

![Copy link]()

Removes a discount from a deal, changing the deal value if the deal has one-time products attached.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/deals/{id}/discounts/{discount\_id}

###### Path parameters

id

integer

required

The ID of the deal

discount\_id

string

required

The ID of the discount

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

#### Delete a follower from a deal

![Copy link]()

Deletes a user follower from the deal.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

DELETE

/api/v2/deals/{id}/followers/{follower\_id}

###### Path parameters

id

integer

required

The ID of the deal

follower\_id

integer

required

The ID of the following user

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a participant from a deal

![Copy link]()

Deletes a participant from a deal.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/deals/{id}/participants/{deal\_participant\_id}

###### Path parameters

id

integer

required

The ID of the deal

deal\_participant\_id

integer

required

The ID of the participant of the deal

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