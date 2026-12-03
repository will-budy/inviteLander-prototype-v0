<!-- source: https://developers.pipedrive.com/docs/api/v1/Persons | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "The Persons API holds contacts associated with an organization. Find: ✓ URL Endpoint Parameters, ✓ Responses, ✓ GET, POST, PATCH, DELETE Requests ✓ and More."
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

[Get all persons GET /api/v2/persons](#getPersons)

[Get details of a person GET /api/v2/persons/{id}](#getPerson)

[List updates about person field values GET /api/v1/persons/{id}/changelog](#getPersonChangelog)

[List files attached to a person GET /api/v1/persons/{id}/files](#getPersonFiles)

[List updates about a person GET /api/v1/persons/{id}/flow](#getPersonUpdates)

[List followers of a person GET /api/v2/persons/{id}/followers](#getPersonFollowers)

[List followers changelog of a person GET /api/v2/persons/{id}/followers/changelog](#getPersonFollowersChangelog)

[List mail messages associated with a person GET /api/v1/persons/{id}/mailMessages](#getPersonMailMessages)

[List permitted users GET /api/v1/persons/{id}/permittedUsers](#getPersonUsers)

[Get picture of a person GET /api/v2/persons/{id}/picture](#getPersonPicture)

[List products associated with a person GET /api/v1/persons/{id}/products](#getPersonProducts)

[Search persons GET /api/v2/persons/search](#searchPersons)

[Add a new person POST /api/v2/persons](#addPerson)

[Add a follower to a person POST /api/v2/persons/{id}/followers](#addPersonFollower)

[Add person picture POST /api/v1/persons/{id}/picture](#addPersonPicture)

[Merge two persons PUT /api/v1/persons/{id}/merge](#mergePersons)

[Update a person PATCH /api/v2/persons/{id}](#updatePerson)

[Delete a person DELETE /api/v2/persons/{id}](#deletePerson)

[Delete a follower from a person DELETE /api/v2/persons/{id}/followers/{follower\_id}](#deletePersonFollower)

[Delete person picture DELETE /api/v1/persons/{id}/picture](#deletePersonPicture)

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

## Persons

Run in Postman

Persons are your contacts, the customers you are doing deals with. Each person can belong to an organization. Persons should not be confused with users.

#### Get all persons

![Copy link]()

Returns data about all persons. Fields `ims`, `postal_address`, `notes`, `birthday`, and `job_title` are only included if contact sync is enabled for the company.

API v2

##### Cost

10

###### Request

GET

/api/v2/persons

###### Query parameters

filter\_id

integer

If supplied, only persons matching the specified filter are returned

ids

array

Optional comma separated array of up to 100 entity ids to fetch. If filter\_id is provided, this is ignored. If any of the requested entities do not exist or are not visible, they are not included in the response.

owner\_id

integer

If supplied, only persons owned by the specified user are returned. If filter\_id is provided, this is ignored.

org\_id

integer

If supplied, only persons linked to the specified organization are returned. If filter\_id is provided, this is ignored.

deal\_id

integer

If supplied, only persons linked to the specified deal are returned. If filter\_id is provided, this is ignored.

updated\_since

string

If set, only persons with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

updated\_until

string

If set, only persons with an `update_time` earlier than this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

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

Optional comma separated string array of additional fields to include.  
`marketing_status` and `doi_status` can only be included if the company has marketing app enabled.  
`track_open` and `track_click` can only be included if the company has the Email tracking consent setting enabled.

Values

next\_activity\_id

last\_activity\_id

open\_deals\_count

related\_open\_deals\_count

closed\_deals\_count

related\_closed\_deals\_count

participant\_open\_deals\_count

participant\_closed\_deals\_count

email\_messages\_count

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

last\_incoming\_mail\_time

last\_outgoing\_mail\_time

marketing\_status

doi\_status

track\_open

track\_click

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

#### Get details of a person

![Copy link]()

Returns the details of a specific person.  
Fields `ims`, `postal_address`, `notes`, `birthday`, and `job_title` are only included if contact sync is enabled for the company.

API v2

##### Cost

1

###### Request

GET

/api/v2/persons/{id}

###### Path parameters

id

integer

required

The ID of the person

###### Query parameters

include\_fields

array

Optional comma separated string array of additional fields to include.  
`marketing_status` and `doi_status` can only be included if the company has marketing app enabled.  
`track_open` and `track_click` can only be included if the company has the Email tracking consent setting enabled.

Values

next\_activity\_id

last\_activity\_id

open\_deals\_count

related\_open\_deals\_count

closed\_deals\_count

related\_closed\_deals\_count

participant\_open\_deals\_count

participant\_closed\_deals\_count

email\_messages\_count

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

last\_incoming\_mail\_time

last\_outgoing\_mail\_time

marketing\_status

doi\_status

track\_open

track\_click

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

#### List updates about person field values

![Copy link]()

Lists updates about field values of a person.

API v1

##### Cost

20

###### Request

GET

/api/v1/persons/{id}/changelog

###### Path parameters

id

integer

required

The unique ID of the person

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

#### List files attached to a person

![Copy link]()

Lists files associated with a person.

API v1

##### Cost

20

###### Request

GET

/api/v1/persons/{id}/files

###### Path parameters

id

integer

required

The unique ID of the person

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

#### List updates about a person

![Copy link]()

Lists updates about a person.  
If a company uses the [Campaigns product](https://pipedrive.readme.io/docs/campaigns-in-pipedrive-api), then this endpoint's response will also include updates for the `marketing_status` field.  
If the company has the Email tracking consent setting enabled, the response can also include updates to `track_open` and `track_click` fields.

API v1

##### Cost

40

###### Request

GET

/api/v1/persons/{id}/flow

###### Path parameters

id

integer

required

The unique ID of the person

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

#### List followers of a person

![Copy link]()

Lists users who are following the person.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/persons/{id}/followers

###### Path parameters

id

integer

required

The ID of the person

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

#### List followers changelog of a person

![Copy link]()

Lists changelogs about users have followed the person.

API v2

##### Cost

10

###### Request

GET

/api/v2/persons/{id}/followers/changelog

###### Path parameters

id

integer

required

The ID of the person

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

#### List mail messages associated with a person

![Copy link]()

Lists mail messages associated with a person.

API v1

##### Cost

20

###### Request

GET

/api/v1/persons/{id}/mailMessages

###### Path parameters

id

integer

required

The unique ID of the person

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

List users permitted to access a person.

API v1

##### Cost

10

###### Request

GET

/api/v1/persons/{id}/permittedUsers

###### Path parameters

id

integer

required

The unique ID of the person

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get picture of a person

![Copy link]()

Returns the picture associated with a person. The picture URLs include both 128x128 and 512x512 pixel versions.

API v2

##### Cost

1

###### Request

GET

/api/v2/persons/{id}/picture

###### Path parameters

id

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

#### List products associated with a person

![Copy link]()

Lists products associated with a person.

API v1

##### Cost

20

###### Request

GET

/api/v1/persons/{id}/products

###### Path parameters

id

integer

required

The unique ID of the person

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

#### Search persons

![Copy link]()

Searches all persons by name, email, phone, notes and/or custom fields. This endpoint is a wrapper of [/v1/itemSearch](https://developers.pipedrive.com/docs/api/v1/ItemSearch#searchItem) with a narrower OAuth scope. Found persons can be filtered by organization ID.

API v2

##### Cost

20

###### Request

GET

/api/v2/persons/search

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

email

notes

phone

name

exact\_match

boolean

When enabled, only full exact matches against the given term are returned. It is **not** case sensitive.

organization\_id

integer

Will filter persons by the provided organization ID. The upper limit of found persons associated with the organization is 2000.

include\_fields

array

Supports including optional fields in the results which are not provided by default

Values

person.picture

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

#### Add a new person

![Copy link]()

Adds a new person.  
The `im`, `postal_address`, `notes`, `birthday` and `job_title` fields don't exist by default in Pipedrive and are only created when you set up your contact sync — attempting to set any of them without contact sync enabled returns a 403.  
If the company uses the [Campaigns product](https://pipedrive.readme.io/docs/campaigns-in-pipedrive-api), then this endpoint will also accept and return the `marketing_status` field.  
If the company has the Email tracking consent setting enabled, then this endpoint will also accept and return the `track_open` and `track_click` fields.  
To set the first and last name separately, send both `first_name` and `last_name` instead of `name`. Don't combine them with `name` or send only one of them.

API v2

##### Cost

5

###### Request

POST

/api/v2/persons

###### Body parameters

application/json

name

string

The name of the person. Required unless both `first_name` and `last_name` are given; do not combine it with them.

first\_name

string

The first name of the person. Must be sent together with `last_name` and cannot be combined with `name`. Can be an empty string if `last_name` is not empty. The value is saved as given, without automatic name splitting.

last\_name

string

The last name of the person. Must be sent together with `first_name` and cannot be combined with `name`. Can be an empty string if `first_name` is not empty. The value is saved as given, without automatic name splitting.

owner\_id

integer

The ID of the user who owns the person

org\_id

integer

The ID of the organization linked to the person

add\_time

string

The creation date and time of the person

emails

array

The emails of the person

value

string

The email address of the person

primary

boolean

Whether the email is primary or not

label

string

The email address classification label

phones

array

The phones of the person

value

string

The phone number of the person

primary

boolean

Whether the phone number is primary or not

label

string

The phone number classification label

visible\_to

integer

The visibility of the person

label\_ids

array

The IDs of labels assigned to the person

postal\_address

object

Postal address of the person, included if contact sync is enabled for the company

value

string

The full address of the person

country

string

Country of the person

admin\_area\_level\_1

string

Admin area level 1 (e.g. state) of the person

admin\_area\_level\_2

string

Admin area level 2 (e.g. county) of the person

locality

string

Locality (e.g. city) of the person

sublocality

string

Sublocality (e.g. neighborhood) of the person

route

string

Route (e.g. street) of the person

street\_number

string

Street number of the person

subpremise

string

Subpremise (e.g. apartment/suite number) of the person

postal\_code

string

Postal code of the person

notes

string

Contact sync notes of the person, maximum 10 000 characters. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

im

array

The instant messaging accounts of the person. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

value

string

The instant messaging account of the person

primary

boolean

Whether the instant messaging account is primary or not

label

string

The instant messaging account classification label

birthday

string

The birthday of the person. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

job\_title

string

The job title of the person. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

marketing\_status

string

If the person does not have a valid email address, then the marketing status is **not set** and `no_consent` is returned for the `marketing_status` value when the new person is created. If the change is forbidden, the status will remain unchanged for every call that tries to modify the marketing status. Please be aware that it is only allowed **once** to change the marketing status from an old status to a new one.

| Value | Description |
| --- | --- |
| `no_consent` | The customer has not given consent to receive any marketing communications |
| `unsubscribed` | The customers have unsubscribed from ALL marketing communications |
| `subscribed` | The customers are subscribed and are counted towards marketing caps |
| `archived` | The customers with `subscribed` status can be moved to `archived` to save consent, but they are not paid for |

Values

no\_consent

unsubscribed

subscribed

archived

track\_open

string

The email open tracking consent of the person. Only accepted if the company has the Email tracking consent setting enabled.

| Value | Description |
| --- | --- |
| `no_preference_set` | The person has not set a preference |
| `consent_given` | The person has given consent |
| `consent_declined` | The person has declined consent |

Values

no\_preference\_set

consent\_given

consent\_declined

track\_click

string

The email link click tracking consent of the person. Only accepted if the company has the Email tracking consent setting enabled.

| Value | Description |
| --- | --- |
| `no_preference_set` | The person has not set a preference |
| `consent_given` | The person has given consent |
| `consent_declined` | The person has declined consent |

Values

no\_preference\_set

consent\_given

consent\_declined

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

#### Add a follower to a person

![Copy link]()

Adds a user as a follower to the person.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

POST

/api/v2/persons/{id}/followers

###### Path parameters

id

integer

required

The ID of the person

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

#### Add person picture

![Copy link]()

Adds a picture to a person. If a picture is already set, the old picture will be replaced. Added image (or the cropping parameters supplied with the request) should have an equal width and height and should be at least 128 pixels. GIF, JPG and PNG are accepted. All added images will be resized to 128 and 512 pixel wide squares.

API v1

##### Cost

10

###### Request

POST

/api/v1/persons/{id}/picture

###### Path parameters

id

integer

required

The unique ID of the person

###### Body parameters

multipart/form-data

file

string

required

One image supplied in the multipart/form-data encoding

Format

binary

crop\_x

integer

X coordinate to where start cropping form (in pixels)

crop\_y

integer

Y coordinate to where start cropping form (in pixels)

crop\_width

integer

The width of the cropping area (in pixels)

crop\_height

integer

The height of the cropping area (in pixels)

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Merge two persons

![Copy link]()

Merges a person with another person. For more information, see the tutorial for [merging two persons](https://pipedrive.readme.io/docs/merging-two-persons).

API v1

##### Cost

40

###### Request

PUT

/api/v1/persons/{id}/merge

###### Path parameters

id

integer

required

The unique ID of the person

###### Body parameters

application/json

merge\_with\_id

integer

required

The ID of the person that will not be overwritten. This person’s data will be prioritized in case of conflict with the other person.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a person

![Copy link]()

Updates the properties of a person.  
The `im`, `postal_address`, `notes`, `birthday` and `job_title` fields don't exist by default in Pipedrive and are only created when you set up your contact sync — attempting to set any of them without contact sync enabled returns a 403.  
If the company uses the [Campaigns product](https://pipedrive.readme.io/docs/campaigns-in-pipedrive-api), then this endpoint will also accept and return the `marketing_status` field.  
If the company has the Email tracking consent setting enabled, then this endpoint will also accept and return the `track_open` and `track_click` fields.  
To change the first or last name separately, send `first_name` and/or `last_name` instead of `name`; a part you leave out keeps its current value. Don't combine them with `name`.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/persons/{id}

###### Path parameters

id

integer

required

The ID of the person

###### Body parameters

application/json

name

string

The name of the person. Cannot be combined with `first_name` or `last_name`.

first\_name

string

The first name of the person. Cannot be combined with `name`. If sent without `last_name`, the person's current last name is kept. The value is saved as given, without automatic name splitting.

last\_name

string

The last name of the person. Cannot be combined with `name`. If sent without `first_name`, the person's current first name is kept. The value is saved as given, without automatic name splitting.

owner\_id

integer

The ID of the user who owns the person

org\_id

integer

The ID of the organization linked to the person

emails

array

The emails of the person

value

string

The email address of the person

primary

boolean

Whether the email is primary or not

label

string

The email address classification label

phones

array

The phones of the person

value

string

The phone number of the person

primary

boolean

Whether the phone number is primary or not

label

string

The phone number classification label

visible\_to

integer

The visibility of the person

label\_ids

array

The IDs of labels assigned to the person

postal\_address

object

Postal address of the person, included if contact sync is enabled for the company

value

string

The full address of the person

country

string

Country of the person

admin\_area\_level\_1

string

Admin area level 1 (e.g. state) of the person

admin\_area\_level\_2

string

Admin area level 2 (e.g. county) of the person

locality

string

Locality (e.g. city) of the person

sublocality

string

Sublocality (e.g. neighborhood) of the person

route

string

Route (e.g. street) of the person

street\_number

string

Street number of the person

subpremise

string

Subpremise (e.g. apartment/suite number) of the person

postal\_code

string

Postal code of the person

notes

string

Contact sync notes of the person, maximum 10 000 characters. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

im

array

The instant messaging accounts of the person. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

value

string

The instant messaging account of the person

primary

boolean

Whether the instant messaging account is primary or not

label

string

The instant messaging account classification label

birthday

string

The birthday of the person. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

job\_title

string

The job title of the person. Only accepted when contact sync is enabled for the company; otherwise the request returns 403.

marketing\_status

string

If the person does not have a valid email address, then the marketing status is **not set** and `no_consent` is returned for the `marketing_status` value when the new person is created. If the change is forbidden, the status will remain unchanged for every call that tries to modify the marketing status. Please be aware that it is only allowed **once** to change the marketing status from an old status to a new one.

| Value | Description |
| --- | --- |
| `no_consent` | The customer has not given consent to receive any marketing communications |
| `unsubscribed` | The customers have unsubscribed from ALL marketing communications |
| `subscribed` | The customers are subscribed and are counted towards marketing caps |
| `archived` | The customers with `subscribed` status can be moved to `archived` to save consent, but they are not paid for |

Values

no\_consent

unsubscribed

subscribed

archived

track\_open

string

The email open tracking consent of the person. Only accepted if the company has the Email tracking consent setting enabled.

| Value | Description |
| --- | --- |
| `no_preference_set` | The person has not set a preference |
| `consent_given` | The person has given consent |
| `consent_declined` | The person has declined consent |

Values

no\_preference\_set

consent\_given

consent\_declined

track\_click

string

The email link click tracking consent of the person. Only accepted if the company has the Email tracking consent setting enabled.

| Value | Description |
| --- | --- |
| `no_preference_set` | The person has not set a preference |
| `consent_given` | The person has given consent |
| `consent_declined` | The person has declined consent |

Values

no\_preference\_set

consent\_given

consent\_declined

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

#### Delete a person

![Copy link]()

Marks a person as deleted. After 30 days, the person will be permanently deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/persons/{id}

###### Path parameters

id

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

#### Delete a follower from a person

![Copy link]()

Deletes a user follower from the person.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

DELETE

/api/v2/persons/{id}/followers/{follower\_id}

###### Path parameters

id

integer

required

The ID of the person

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

#### Delete person picture

![Copy link]()

Deletes a person’s picture.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/persons/{id}/picture

###### Path parameters

id

integer

required

The unique ID of the person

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