<!-- source: https://developers.pipedrive.com/docs/api/v1/DealFields | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Get data about all 'dealfields' GET fields and more. Reference details on: ✓ URL Endpoint Query/Path/Body Parameters, ✓ GET, POST, PUT, DELETE Requests ✓ and More."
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

[Get all deal fields GET /api/v2/dealFields](#getDealFields)

[Get one deal field GET /api/v2/dealFields/{field\_code}](#getDealField)

[Add a new deal field POST /api/v2/dealFields](#addDealField)

[Add deal field options in bulk POST /api/v2/dealFields/{field\_code}/options](#addDealFieldOptions)

[Update a deal field PATCH /api/v2/dealFields/{field\_code}](#updateDealField)

[Update deal field options in bulk PATCH /api/v2/dealFields/{field\_code}/options](#updateDealFieldOptions)

[Delete multiple deal fields in bulk DELETE /api/v1/dealFields](#deleteDealFields)

[Delete deal field options in bulk DELETE /api/v2/dealFields/{field\_code}/options](#deleteDealFieldOptions)

[Delete a deal field DELETE /api/v2/dealFields/{field\_code}](#deleteDealField)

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

## DealFields

Run in Postman

Deal fields represent the near-complete schema for a deal in the context of the company of the authorized user. Each company can have a different schema for their deals, with various custom fields. In the context of using deal fields as a schema for defining the data fields of a deal, it must be kept in mind that some types of custom fields can have additional data fields which are not separate deal fields per se. Such is the case with monetary, daterange and timerange fields – each of these fields will have one additional data field in addition to the one presented in the context of deal fields. For example, if there is a monetary field with the key `ffk9s9` stored on the account, `ffk9s9` would hold the numeric value of the field, and `ffk9s9_currency` would hold the ISO currency code that goes along with the numeric value. To find out which data fields are available, fetch one deal and list its keys.

#### Get all deal fields

![Copy link]()

Returns metadata about all deal fields in the company.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/dealFields

###### Query parameters

include\_fields

array

Optional comma separated string array of additional data namespaces to include in response

Values

ui\_visibility

important\_fields

required\_fields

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

#### Get one deal field

![Copy link]()

Returns metadata about a specific deal field.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

1

###### Request

GET

/api/v2/dealFields/{field\_code}

###### Path parameters

field\_code

string

required

The unique code identifying the field

###### Query parameters

include\_fields

array

Optional comma separated string array of additional data namespaces to include in response

Values

ui\_visibility

important\_fields

required\_fields

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a new deal field

![Copy link]()

Creates a new deal custom field.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

POST

/api/v2/dealFields

###### Body parameters

application/json

field\_name

string

required

Field name

field\_type

string

required

The type of the field

| Value | Description |
| --- | --- |
| `varchar` | Text (up to 255 characters) |
| `varchar_auto` | Autocomplete text (up to 255 characters) |
| `text` | Long text (up to 65k characters) |
| `double` | Numeric value |
| `monetary` | Monetary field (has a numeric value and a currency value) |
| `date` | Date (format YYYY-MM-DD) |
| `set` | Options field with a possibility of having multiple chosen options |
| `enum` | Options field with a single possible chosen option |
| `user` | User field (contains a user ID of another Pipedrive user) |
| `org` | Organization field (contains an organization ID which is stored on the same account) |
| `people` | Person field (contains a person ID which is stored on the same account) |
| `phone` | Phone field (up to 255 numbers and/or characters) |
| `time` | Time field (format HH:MM:SS) |
| `timerange` | Time-range field (has a start time and end time value, both HH:MM:SS) |
| `daterange` | Date-range field (has a start date and end date value, both YYYY-MM-DD) |
| `address` | Address field |

Values

varchar

text

double

phone

date

daterange

time

timerange

set

enum

varchar\_auto

address

monetary

org

people

user

options

array

Field options (required for enum and set field types)

label

string

required

The option label

ui\_visibility

object

UI visibility settings for the field. Controls where the field appears in the Pipedrive web UI.

add\_visible\_flag

boolean

Whether the field is shown in the add deal modal. Default is false. Cannot be set to false for required system fields (title, pipeline, stage\_id, probability).

details\_visible\_flag

boolean

Whether the field is shown in the deal details view. Default is true.

Default

true

projects\_detail\_visible\_flag

boolean

Whether the field is shown in the project details view when the deal is linked to a project. Default is false.

show\_in\_pipelines

object

Controls which pipelines display this field. Default is show\_in\_all=true. Note that fields marked as important or required must be visible in the pipelines where they are configured.

show\_in\_all

boolean

When true, the field is visible in all pipelines. When false, visibility is controlled by pipeline\_ids. Default is true.

Default

true

pipeline\_ids

array

Array of pipeline IDs where the field should be visible. Only used when show\_in\_all is false. Must reference valid, active pipelines.

important\_fields

object

Configuration for highlighting the field at specific stages.

enabled

boolean

Whether the field is marked as important. When false, the field is not highlighted. When true with empty stage\_ids, the field is important everywhere. When true with specific stage\_ids, the field is important only at those stages. Default is false.

stage\_ids

array

Array of deal stage IDs where this field should be highlighted as important. Must reference valid, active deal stages. Empty array when enabled is false. The stages must be in pipelines where this field is visible (show\_in\_pipelines).

Default

\[]

required\_fields

object

Required fields configuration for marking the field as mandatory when interacted with in the Pipedrive web UI.

enabled

boolean

Whether the field is required. When false, the field is optional. When true with empty stage\_ids, the field is required everywhere. When true with specific stage\_ids, the field is required only at those stages. Default is false.

stage\_ids

array

Array of deal stage IDs where this field is required. Must reference valid, active deal stages. Empty array when enabled is false. The stages must be in pipelines where this field is visible (show\_in\_pipelines).

Default

\[]

statuses

object

Pipeline-specific status requirements for when deals are won or lost. Keys are pipeline IDs (as strings), values are arrays of status strings ('won', 'lost'). Example - `{"1":["won","lost"],"2":["won"]}` means the field is required when marking deals as won or lost in pipeline 1, and only when won in pipeline 2. Must reference valid, active pipelines.

Default

{}

description

string

Field description

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add deal field options in bulk

![Copy link]()

Adds new options to a deal custom field that supports options (enum or set field types). This operation is atomic - all options are added or none are added. Returns only the newly added options.

API v2

##### Cost

5

###### Request

POST

/api/v2/dealFields/{field\_code}/options

###### Path parameters

field\_code

string

required

The unique code identifying the field

###### Body parameters

application/json

\[ ]

array

Array of options to add. Each item must contain a label. At least one option is required.

label

string

required

The display label for the new option

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - "additional\_data":null

#### Update a deal field

![Copy link]()

Updates a deal custom field. The field\_code and field\_type cannot be changed. At least one field must be provided in the request body.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

PATCH

/api/v2/dealFields/{field\_code}

###### Path parameters

field\_code

string

required

The unique code identifying the field

###### Body parameters

application/json

field\_name

string

Field name

ui\_visibility

object

UI visibility settings for the field. Controls where the field appears in the Pipedrive web UI.

add\_visible\_flag

boolean

Whether the field is shown in the add deal modal. Default is false. Cannot be set to false for required system fields (title, pipeline, stage\_id, probability).

details\_visible\_flag

boolean

Whether the field is shown in the deal details view. Default is true.

Default

true

projects\_detail\_visible\_flag

boolean

Whether the field is shown in the project details view when the deal is linked to a project. Default is false.

show\_in\_pipelines

object

Controls which pipelines display this field. Default is show\_in\_all=true. Note that fields marked as important or required must be visible in the pipelines where they are configured.

show\_in\_all

boolean

When true, the field is visible in all pipelines. When false, visibility is controlled by pipeline\_ids. Default is true.

Default

true

pipeline\_ids

array

Array of pipeline IDs where the field should be visible. Only used when show\_in\_all is false. Must reference valid, active pipelines.

important\_fields

object

Configuration for highlighting the field at specific stages.

enabled

boolean

Whether the field is marked as important. When false, the field is not highlighted. When true with empty stage\_ids, the field is important everywhere. When true with specific stage\_ids, the field is important only at those stages. Default is false.

stage\_ids

array

Array of deal stage IDs where this field should be highlighted as important. Must reference valid, active deal stages. Empty array when enabled is false. The stages must be in pipelines where this field is visible (show\_in\_pipelines).

Default

\[]

required\_fields

object

Required fields configuration for marking the field as mandatory when interacted with in the Pipedrive web UI.

enabled

boolean

Whether the field is required. When false, the field is optional. When true with empty stage\_ids, the field is required everywhere. When true with specific stage\_ids, the field is required only at those stages. Default is false.

stage\_ids

array

Array of deal stage IDs where this field is required. Must reference valid, active deal stages. Empty array when enabled is false. The stages must be in pipelines where this field is visible (show\_in\_pipelines).

Default

\[]

statuses

object

Pipeline-specific status requirements for when deals are won or lost. Keys are pipeline IDs (as strings), values are arrays of status strings ('won', 'lost'). Example - `{"1":["won","lost"],"2":["won"]}` means the field is required when marking deals as won or lost in pipeline 1, and only when won in pipeline 2. Must reference valid, active pipelines.

Default

{}

description

string

Field description

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update deal field options in bulk

![Copy link]()

Updates existing options for a deal custom field. This operation is atomic and fails if any of the specified option IDs do not exist. Returns only the updated options.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/dealFields/{field\_code}/options

###### Path parameters

field\_code

string

required

The unique code identifying the field

###### Body parameters

application/json

\[ ]

array

Array of options to update. Each item must contain an ID and the updated label. At least one option is required. The entire request fails if any option does not exist.

id

integer

required

The unique identifier of the option to update

label

string

required

The new display label for the option

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - "additional\_data":null

#### Delete multiple deal fields in bulk

![Copy link]()

Marks multiple deal fields as deleted.

API v1

##### Cost

10

###### Request

DELETE

/api/v1/dealFields

###### Query parameters

ids

array

required

The comma-separated field IDs to delete

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete deal field options in bulk

![Copy link]()

Removes existing options from a deal custom field. This operation is atomic and fails if any of the specified option IDs do not exist. Returns only the deleted options.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/dealFields/{field\_code}/options

###### Path parameters

field\_code

string

required

The unique code identifying the field

###### Body parameters

application/json

\[ ]

array

Array of option IDs to delete. Each item must contain an ID of the option to delete. At least one option ID is required. The entire request fails if any option does not exist.

id

integer

required

The unique identifier of the option to delete

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - "additional\_data":null

#### Delete a deal field

![Copy link]()

Marks a custom field as deleted.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

DELETE

/api/v2/dealFields/{field\_code}

###### Path parameters

field\_code

string

required

The unique code identifying the field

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