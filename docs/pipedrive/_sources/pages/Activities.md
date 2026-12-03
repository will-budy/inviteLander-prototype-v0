<!-- source: https://developers.pipedrive.com/docs/api/v1/Activities | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "View and reference details on 'Activities' endpoints: ✓ URL Endpoint Query/Path Parameters, ✓ Responses ✓ GET/POST/PUT/DELETE Requests, ✓ and More."
---

API Reference

###### API Reference

[Getting started](https://developers.pipedrive.com/docs/api/v1)

###### Endpoints

[Activities](https://developers.pipedrive.com/docs/api/v1/Activities)

[Get all activities GET /api/v2/activities](#getActivities)

[Get details of an activity GET /api/v2/activities/{id}](#getActivity)

[Add a new activity POST /api/v2/activities](#addActivity)

[Update an activity PATCH /api/v2/activities/{id}](#updateActivity)

[Delete an activity DELETE /api/v2/activities/{id}](#deleteActivity)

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

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

## Activities

Run in Postman

Activities are appointments/tasks/events on a calendar that can be associated with a deal, a lead, a person and an organization. Activities can be of different type (such as call, meeting, lunch or a custom type - see ActivityTypes object) and can be assigned to a particular user. Note that activities can also be created without a specific date/time.

#### Get all activities

![Copy link]()

Returns data about all activities.

API v2

##### Cost

10

###### Request

GET

/api/v2/activities

###### Query parameters

filter\_id

integer

If supplied, only activities matching the specified filter are returned

ids

array

Optional comma separated array of up to 100 entity ids to fetch. If filter\_id is provided, this is ignored. If any of the requested entities do not exist or are not visible, they are not included in the response.

owner\_id

integer

If supplied, only activities owned by the specified user are returned. If filter\_id is provided, this is ignored.

deal\_id

integer

If supplied, only activities linked to the specified deal are returned. If filter\_id is provided, this is ignored.

lead\_id

string

If supplied, only activities linked to the specified lead are returned. If filter\_id is provided, this is ignored.

person\_id

integer

If supplied, only activities whose primary participant is the given person are returned. If filter\_id is provided, this is ignored.

org\_id

integer

If supplied, only activities linked to the specified organization are returned. If filter\_id is provided, this is ignored.

done

boolean

If supplied, only activities with specified 'done' flag value are returned

updated\_since

string

If set, only activities with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

updated\_until

string

If set, only activities with an `update_time` earlier than this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

sort\_by

string

The field to sort by. Supported fields: `id`, `update_time`, `add_time`, `due_date`.

Default

id

Values

id

update\_time

add\_time

due\_date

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

attendees

custom\_fields

array

Optional comma separated string array of custom fields keys to include. If you are only interested in a particular set of custom fields, please use this parameter for faster results and smaller response.  
A maximum of 15 keys is allowed.

include\_option\_labels

boolean

When provided with a 'true' value, single option and multiple option custom fields values contain objects in the form of '{ id: number, label: string }' instead of plain id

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

#### Get details of an activity

![Copy link]()

Returns the details of a specific activity.

API v2

##### Cost

1

###### Request

GET

/api/v2/activities/{id}

###### Path parameters

id

integer

required

The ID of the activity

###### Query parameters

include\_fields

array

Optional comma separated string array of additional fields to include

Values

attendees

custom\_fields

array

Optional comma separated string array of custom fields keys to include. If you are only interested in a particular set of custom fields, please use this parameter for faster results and smaller response.  
A maximum of 15 keys is allowed.

include\_option\_labels

boolean

When provided with a 'true' value, single option and multiple option custom fields values contain objects in the form of '{ id: number, label: string }' instead of plain id

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a new activity

![Copy link]()

Adds a new activity.

API v2

##### Cost

5

###### Request

POST

/api/v2/activities

###### Body parameters

application/json

subject

string

The subject of the activity

type

string

The type of the activity

owner\_id

integer

The ID of the user who owns the activity

deal\_id

integer

The ID of the deal linked to the activity

lead\_id

string

The ID of the lead linked to the activity

org\_id

integer

The ID of the organization linked to the activity

project\_id

integer

The ID of the project linked to the activity

due\_date

string

The due date of the activity

due\_time

string

The due time of the activity

duration

string

The duration of the activity

busy

boolean

Whether the activity marks the assignee as busy or not in their calendar

done

boolean

Whether the activity is marked as done or not

location

object

Location of the activity

value

string

The full address of the activity

country

string

Country of the activity

admin\_area\_level\_1

string

Admin area level 1 (e.g. state) of the activity

admin\_area\_level\_2

string

Admin area level 2 (e.g. county) of the activity

locality

string

Locality (e.g. city) of the activity

sublocality

string

Sublocality (e.g. neighborhood) of the activity

route

string

Route (e.g. street) of the activity

street\_number

string

Street number of the activity

subpremise

string

Subpremise (e.g. apartment/suite number) of the activity

postal\_code

string

Postal code of the activity

participants

array

The participants of the activity. Use this to set the activity's person — a primary participant (`primary: true`) sets `person_id` on the activity.

person\_id

integer

The ID of the person

primary

boolean

Whether the person is the primary participant or not

attendees

array

The attendees of the activity

email

string

The email address of the attendee

name

string

The name of the attendee

status

string

The status of the attendee

is\_organizer

boolean

Whether the attendee is the organizer or not

person\_id

integer

The ID of the person if the attendee has a person record

user\_id

integer

The ID of the user if the attendee is a user

public\_description

string

The public description of the activity

priority

integer

The priority of the activity. Mappable to a specific string using activityFields API.

outcome

integer

The ID of the Outcome for the activity. The available Outcome values depend on the activity type and can be retrieved using the Activity Fields API. Set to `null` to clear the Outcome.

note

string

The note of the activity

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

#### Update an activity

![Copy link]()

Updates the properties of an activity.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/activities/{id}

###### Path parameters

id

integer

required

The ID of the activity

###### Body parameters

application/json

subject

string

The subject of the activity

type

string

The type of the activity

owner\_id

integer

The ID of the user who owns the activity

deal\_id

integer

The ID of the deal linked to the activity

lead\_id

string

The ID of the lead linked to the activity

org\_id

integer

The ID of the organization linked to the activity

project\_id

integer

The ID of the project linked to the activity

due\_date

string

The due date of the activity

due\_time

string

The due time of the activity

duration

string

The duration of the activity

busy

boolean

Whether the activity marks the assignee as busy or not in their calendar

done

boolean

Whether the activity is marked as done or not

location

object

Location of the activity

value

string

The full address of the activity

country

string

Country of the activity

admin\_area\_level\_1

string

Admin area level 1 (e.g. state) of the activity

admin\_area\_level\_2

string

Admin area level 2 (e.g. county) of the activity

locality

string

Locality (e.g. city) of the activity

sublocality

string

Sublocality (e.g. neighborhood) of the activity

route

string

Route (e.g. street) of the activity

street\_number

string

Street number of the activity

subpremise

string

Subpremise (e.g. apartment/suite number) of the activity

postal\_code

string

Postal code of the activity

participants

array

The participants of the activity. Use this to set the activity's person — a primary participant (`primary: true`) sets `person_id` on the activity.

person\_id

integer

The ID of the person

primary

boolean

Whether the person is the primary participant or not

attendees

array

The attendees of the activity

email

string

The email address of the attendee

name

string

The name of the attendee

status

string

The status of the attendee

is\_organizer

boolean

Whether the attendee is the organizer or not

person\_id

integer

The ID of the person if the attendee has a person record

user\_id

integer

The ID of the user if the attendee is a user

public\_description

string

The public description of the activity

priority

integer

The priority of the activity. Mappable to a specific string using activityFields API.

outcome

integer

The ID of the Outcome for the activity. The available Outcome values depend on the activity type and can be retrieved using the Activity Fields API. Set to `null` to clear the Outcome.

note

string

The note of the activity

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

#### Delete an activity

![Copy link]()

Marks an activity as deleted. After 30 days, the activity will be permanently deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/activities/{id}

###### Path parameters

id

integer

required

The ID of the activity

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