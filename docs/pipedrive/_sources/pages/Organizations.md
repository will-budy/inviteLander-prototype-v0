<!-- source: https://developers.pipedrive.com/docs/api/v1/Organizations | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Organizations uses API company identifiers for each company you are dealing with. See details on: ✓ GET, PATCH, POST Requests, ✓ Patch, Query, Body Params ✓ and More."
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

[Get all organizations GET /api/v2/organizations](#getOrganizations)

[Get details of a organization GET /api/v2/organizations/{id}](#getOrganization)

[List updates about organization field values GET /api/v1/organizations/{id}/changelog](#getOrganizationChangelog)

[List files attached to an organization GET /api/v1/organizations/{id}/files](#getOrganizationFiles)

[List updates about an organization GET /api/v1/organizations/{id}/flow](#getOrganizationUpdates)

[List followers of an organization GET /api/v2/organizations/{id}/followers](#getOrganizationFollowers)

[List followers changelog of an organization GET /api/v2/organizations/{id}/followers/changelog](#getOrganizationFollowersChangelog)

[List mail messages associated with an organization GET /api/v1/organizations/{id}/mailMessages](#getOrganizationMailMessages)

[List permitted users GET /api/v1/organizations/{id}/permittedUsers](#getOrganizationUsers)

[Search organizations GET /api/v2/organizations/search](#searchOrganization)

[Add a new organization POST /api/v2/organizations](#addOrganization)

[Add a follower to an organization POST /api/v2/organizations/{id}/followers](#addOrganizationFollower)

[Merge two organizations PUT /api/v1/organizations/{id}/merge](#mergeOrganizations)

[Update a organization PATCH /api/v2/organizations/{id}](#updateOrganization)

[Delete a organization DELETE /api/v2/organizations/{id}](#deleteOrganization)

[Delete a follower from an organization DELETE /api/v2/organizations/{id}/followers/{follower\_id}](#deleteOrganizationFollower)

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

## Organizations

Run in Postman

Organizations are companies and other kinds of organizations you are making deals with. Persons can be associated with organizations so that each organization can contain one or more persons.

#### Get all organizations

![Copy link]()

Returns data about all organizations.

API v2

##### Cost

10

###### Request

GET

/api/v2/organizations

###### Query parameters

filter\_id

integer

If supplied, only organizations matching the specified filter are returned

ids

array

Optional comma separated array of up to 100 entity ids to fetch. If filter\_id is provided, this is ignored. If any of the requested entities do not exist or are not visible, they are not included in the response.

owner\_id

integer

If supplied, only organizations owned by the specified user are returned. If filter\_id is provided, this is ignored.

updated\_since

string

If set, only organizations with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

updated\_until

string

If set, only organizations with an `update_time` earlier than this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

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

open\_deals\_count

related\_open\_deals\_count

closed\_deals\_count

related\_closed\_deals\_count

email\_messages\_count

people\_count

activities\_count

done\_activities\_count

undone\_activities\_count

files\_count

notes\_count

followers\_count

won\_deals\_count

related\_won\_deals\_count

lost\_deals\_count

related\_lost\_deals\_count

smart\_bcc\_email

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

#### Get details of a organization

![Copy link]()

Returns the details of a specific organization.

API v2

##### Cost

1

###### Request

GET

/api/v2/organizations/{id}

###### Path parameters

id

integer

required

The ID of the organization

###### Query parameters

include\_fields

array

Optional comma separated string array of additional fields to include

Values

next\_activity\_id

last\_activity\_id

open\_deals\_count

related\_open\_deals\_count

closed\_deals\_count

related\_closed\_deals\_count

email\_messages\_count

people\_count

activities\_count

done\_activities\_count

undone\_activities\_count

files\_count

notes\_count

followers\_count

won\_deals\_count

related\_won\_deals\_count

lost\_deals\_count

related\_lost\_deals\_count

smart\_bcc\_email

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

#### List updates about organization field values

![Copy link]()

Lists updates about field values of an organization.

API v1

##### Cost

20

###### Request

GET

/api/v1/organizations/{id}/changelog

###### Path parameters

id

integer

required

The ID of the organization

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

#### List files attached to an organization

![Copy link]()

Lists files associated with an organization.

API v1

##### Cost

20

###### Request

GET

/api/v1/organizations/{id}/files

###### Path parameters

id

integer

required

The ID of the organization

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

#### List updates about an organization

![Copy link]()

Lists updates about an organization.

API v1

##### Cost

40

###### Request

GET

/api/v1/organizations/{id}/flow

###### Path parameters

id

integer

required

The ID of the organization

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

Whether to show custom field updates or not. 1 = Include custom field changes. If omitted, returns changes without custom field updates.

items

array

A comma-separated string for filtering out item specific updates. (Possible values - activity, plannedActivity, note, file, change, deal, follower, participant, mailMessage, mailMessageWithAttachment, invoice, activityFile, document).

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

#### List followers of an organization

![Copy link]()

Lists users who are following the organization.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/organizations/{id}/followers

###### Path parameters

id

integer

required

The ID of the organization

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

#### List followers changelog of an organization

![Copy link]()

Lists changelogs about users have followed the organization.

API v2

##### Cost

10

###### Request

GET

/api/v2/organizations/{id}/followers/changelog

###### Path parameters

id

integer

required

The ID of the organization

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

#### List mail messages associated with an organization

![Copy link]()

Lists mail messages associated with an organization.

API v1

##### Cost

20

###### Request

GET

/api/v1/organizations/{id}/mailMessages

###### Path parameters

id

integer

required

The ID of the organization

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

#### List permitted users

![Copy link]()

List users permitted to access an organization.

API v1

##### Cost

10

###### Request

GET

/api/v1/organizations/{id}/permittedUsers

###### Path parameters

id

integer

required

The ID of the organization

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Search organizations

![Copy link]()

Searches all organizations by name, address, notes and/or custom fields. This endpoint is a wrapper of [/v1/itemSearch](https://developers.pipedrive.com/docs/api/v1/ItemSearch#searchItem) with a narrower OAuth scope.

API v2

##### Cost

20

###### Request

GET

/api/v2/organizations/search

###### Query parameters

term

string

required

The search term to look for. Minimum 2 characters (or 1 if using `exact_match`). Please note that the search term has to be URL encoded.

fields

array

A comma-separated string array. The fields to perform the search from. Defaults to all of them. Only the following custom field types are searchable: `address`, `varchar`, `text`, `varchar_auto`, `double`, `monetary` and `phone`. Read more about searching by custom fields [here](https://support.pipedrive.com/en/article/search-finding-what-you-need#searching-by-custom-fields).

Values

address

custom\_fields

notes

name

exact\_match

boolean

When enabled, only full exact matches against the given term are returned. It is **not** case sensitive.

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

#### Add a new organization

![Copy link]()

Adds a new organization.

API v2

##### Cost

5

###### Request

POST

/api/v2/organizations

###### Body parameters

application/json

name

string

required

The name of the organization

owner\_id

integer

The ID of the user who owns the organization

add\_time

string

The creation date and time of the organization

visible\_to

integer

The visibility of the organization

label\_ids

array

The IDs of labels assigned to the organization

address

object

The address of the organization

value

string

The full address of the organization

country

string

Country of the organization

admin\_area\_level\_1

string

Admin area level 1 (e.g. state) of the organization

admin\_area\_level\_2

string

Admin area level 2 (e.g. county) of the organization

locality

string

Locality (e.g. city) of the organization

sublocality

string

Sublocality (e.g. neighborhood) of the organization

route

string

Route (e.g. street) of the organization

street\_number

string

Street number of the organization

subpremise

string

Subpremise (e.g. apartment/suite number) of the organization

postal\_code

string

Postal code of the organization

website

string

The website of the organization

linkedin

string

The LinkedIn profile URL of the organization

industry

integer

The industry the organization belongs to

annual\_revenue

integer

The annual revenue of the organization

employee\_count

integer

The number of employees in the organization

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

#### Add a follower to an organization

![Copy link]()

Adds a user as a follower to the organization.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

POST

/api/v2/organizations/{id}/followers

###### Path parameters

id

integer

required

The ID of the organization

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

#### Merge two organizations

![Copy link]()

Merges an organization with another organization. For more information, see the tutorial for [merging two organizations](https://pipedrive.readme.io/docs/merging-two-organizations).

API v1

##### Cost

40

###### Request

PUT

/api/v1/organizations/{id}/merge

###### Path parameters

id

integer

required

The ID of the organization

###### Body parameters

application/json

merge\_with\_id

integer

required

The ID of the organization that the organization will be merged with

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a organization

![Copy link]()

Updates the properties of a organization.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/organizations/{id}

###### Path parameters

id

integer

required

The ID of the organization

###### Body parameters

application/json

name

string

The name of the organization

owner\_id

integer

The ID of the user who owns the organization

visible\_to

integer

The visibility of the organization

label\_ids

array

The IDs of labels assigned to the organization

address

object

The address of the organization

value

string

The full address of the organization

country

string

Country of the organization

admin\_area\_level\_1

string

Admin area level 1 (e.g. state) of the organization

admin\_area\_level\_2

string

Admin area level 2 (e.g. county) of the organization

locality

string

Locality (e.g. city) of the organization

sublocality

string

Sublocality (e.g. neighborhood) of the organization

route

string

Route (e.g. street) of the organization

street\_number

string

Street number of the organization

subpremise

string

Subpremise (e.g. apartment/suite number) of the organization

postal\_code

string

Postal code of the organization

website

string

The website of the organization

linkedin

string

The LinkedIn profile URL of the organization

industry

integer

The industry the organization belongs to

annual\_revenue

integer

The annual revenue of the organization

employee\_count

integer

The number of employees in the organization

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

#### Delete a organization

![Copy link]()

Marks a organization as deleted. After 30 days, the organization will be permanently deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/organizations/{id}

###### Path parameters

id

integer

required

The ID of the organization

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a follower from an organization

![Copy link]()

Deletes a user follower from the organization.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

DELETE

/api/v2/organizations/{id}/followers/{follower\_id}

###### Path parameters

id

integer

required

The ID of the organization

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

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.