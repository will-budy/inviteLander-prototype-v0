<!-- source: https://developers.pipedrive.com/docs/api/v1/ProjectFields | retrieved: 2026-12-03T17:52:42.053Z -->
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

[Get all project fields GET /api/v2/projectFields](#getProjectFields)

[Get one project field GET /api/v2/projectFields/{field\_code}](#getProjectField)

[Create one project field POST /api/v2/projectFields](#addProjectField)

[Add project field options in bulk POST /api/v2/projectFields/{field\_code}/options](#addProjectFieldOptions)

[Update one project field PATCH /api/v2/projectFields/{field\_code}](#updateProjectField)

[Update project field options in bulk PATCH /api/v2/projectFields/{field\_code}/options](#updateProjectFieldOptions)

[Delete one project field DELETE /api/v2/projectFields/{field\_code}](#deleteProjectField)

[Delete project field options in bulk DELETE /api/v2/projectFields/{field\_code}/options](#deleteProjectFieldOptions)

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

## ProjectFields

Run in Postman

Project fields represent the schema for a project in the context of the company of the authorized user. Each company can have a different schema for their projects, with various custom fields.

#### Get all project fields

![Copy link]()

Returns metadata about all project fields in the company.

API v2

Endpoint is in beta

##### Cost

10

###### Request

GET

/api/v2/projectFields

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

#### Get one project field

![Copy link]()

Returns metadata about a specific project field.

API v2

Endpoint is in beta

##### Cost

1

###### Request

GET

/api/v2/projectFields/{field\_code}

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

#### Create one project field

![Copy link]()

Creates a new project custom field.

API v2

Endpoint is in beta

##### Cost

5

###### Request

POST

/api/v2/projectFields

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

Whether the field is shown in the add project modal. Default is false.

details\_visible\_flag

boolean

Whether the field is shown in the project details view. Default is true.

Default

true

important\_fields

object

Configuration for highlighting the field at specific stages.

enabled

boolean

Whether the field is marked as important. When false, the field is not highlighted. When true with empty stage\_ids, the field is important everywhere. When true with specific stage\_ids, the field is important only at those deal stages. Default is false.

stage\_ids

array

Array of deal stage IDs where this project field should be highlighted as important. Must reference valid, active deal stages. Empty array when enabled is false.

Default

\[]

required\_fields

object

Required fields configuration for marking the field as mandatory when interacted with in the Pipedrive web UI.

enabled

boolean

Whether the field is required. When false, the field is optional. When true, the field is required when creating or updating projects. Default is false.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add project field options in bulk

![Copy link]()

Adds new options to a project custom field that supports options (enum or set field types). This operation is atomic - all options are added or none are added. Returns only the newly added options.

API v2

Endpoint is in beta

##### Cost

5

###### Request

POST

/api/v2/projectFields/{field\_code}/options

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

#### Update one project field

![Copy link]()

Updates a project custom field. The field\_code and field\_type cannot be changed. At least one field must be provided in the request body.

API v2

Endpoint is in beta

##### Cost

5

###### Request

PATCH

/api/v2/projectFields/{field\_code}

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

Whether the field is shown in the add project modal. Default is false.

details\_visible\_flag

boolean

Whether the field is shown in the project details view. Default is true.

Default

true

important\_fields

object

Configuration for highlighting the field at specific stages.

enabled

boolean

Whether the field is marked as important. When false, the field is not highlighted. When true with empty stage\_ids, the field is important everywhere. When true with specific stage\_ids, the field is important only at those deal stages. Default is false.

stage\_ids

array

Array of deal stage IDs where this project field should be highlighted as important. Must reference valid, active deal stages. Empty array when enabled is false.

Default

\[]

required\_fields

object

Required fields configuration for marking the field as mandatory when interacted with in the Pipedrive web UI.

enabled

boolean

Whether the field is required. When false, the field is optional. When true, the field is required when creating or updating projects. Default is false.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update project field options in bulk

![Copy link]()

Updates existing options for a project custom field. This operation is atomic and fails if any of the specified option IDs do not exist. Returns only the updated options.

API v2

Endpoint is in beta

##### Cost

5

###### Request

PATCH

/api/v2/projectFields/{field\_code}/options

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

#### Delete one project field

![Copy link]()

Marks a custom field as deleted.

API v2

Endpoint is in beta

##### Cost

3

###### Request

DELETE

/api/v2/projectFields/{field\_code}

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

#### Delete project field options in bulk

![Copy link]()

Removes existing options from a project custom field. This operation is atomic and fails if any of the specified option IDs do not exist. Returns only the deleted options.

API v2

Endpoint is in beta

##### Cost

3

###### Request

DELETE

/api/v2/projectFields/{field\_code}/options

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

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.