<!-- source: https://developers.pipedrive.com/docs/api/v1/Users | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Users are people with access to a specified Pipedrive account. You can view: ✓ One/All Users, ✓ Users by Name, ✓ Current User Data, ✓ User's Followers ✓ and More."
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

[Tasks](https://developers.pipedrive.com/docs/api/v1/Tasks)

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[Get all users GET /api/v1/users](#getUsers)

[Get one user GET /api/v1/users/{id}](#getUser)

[List followers of a user GET /api/v2/users/{id}/followers](#getUserFollowers)

[List user permissions GET /api/v1/users/{id}/permissions](#getUserPermissions)

[List role assignments GET /api/v1/users/{id}/roleAssignments](#getUserRoleAssignments)

[List user role settings GET /api/v1/users/{id}/roleSettings](#getUserRoleSettings)

[Find users by name GET /api/v1/users/find](#findUsersByName)

[Get current user data GET /api/v1/users/me](#getCurrentUser)

[Add a new user POST /api/v1/users](#addUser)

[Update user details PUT /api/v1/users/{id}](#updateUser)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

## Users

Run in Postman

Users are people with access to your Pipedrive account. A user may belong to one or many Pipedrive accounts, so deleting a user from one Pipedrive account will not remove the user from the data store if he/she is connected to multiple accounts. Users should not be confused with persons.

#### Get all users

![Copy link]()

Returns data about all users within the company.

API v1

##### Cost

20

###### Request

GET

/api/v1/users

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get one user

![Copy link]()

Returns data about a specific user within the company.

API v1

##### Cost

2

###### Request

GET

/api/v1/users/{id}

###### Path parameters

id

integer

required

The ID of the user

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### List followers of a user

![Copy link]()

Lists users who are following the user.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/users/{id}/followers

###### Path parameters

id

integer

required

The ID of the user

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

#### List user permissions

![Copy link]()

Lists aggregated permissions over all assigned permission sets for a user.

API v1

##### Cost

10

###### Request

GET

/api/v1/users/{id}/permissions

###### Path parameters

id

integer

required

The ID of the user

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### List role assignments

![Copy link]()

Lists role assignments for a user.

API v1

##### Cost

10

###### Request

GET

/api/v1/users/{id}/roleAssignments

###### Path parameters

id

integer

required

The ID of the user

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

#### List user role settings

![Copy link]()

Lists the settings of user's assigned role.

API v1

##### Cost

10

###### Request

GET

/api/v1/users/{id}/roleSettings

###### Path parameters

id

integer

required

The ID of the user

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Find users by name

![Copy link]()

Finds users by their name.

API v1

##### Cost

40

###### Request

GET

/api/v1/users/find

###### Query parameters

term

string

required

The search term to look for

search\_by\_email

number

When enabled, the term will only be matched against email addresses of users. Default: `false`.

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

#### Get current user data

![Copy link]()

Returns data about an authorized user within the company with bound company data: company ID, company name, and domain. Note that the `locale` property means 'Date/number format' in the Pipedrive account settings, not the chosen language.

API v1

##### Cost

2

###### Request

GET

/api/v1/users/me

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a new user

![Copy link]()

Adds a new user to the company, returns the ID upon success.

API v1

##### Cost

10

###### Request

POST

/api/v1/users

###### Body parameters

application/json

email

string

required

The email of the user

access

array

The access given to the user. Each item in the array represents access to a specific app. Optionally may include either admin flag or permission set ID to specify which access to give within the app. If both are omitted, the default access for the corresponding app will be used. It requires structure as follows: `[{ app: 'sales', permission_set_id: '62cc4d7f-4038-4352-abf3-a8c1c822b631' }, { app: 'global', admin: true }, { app: 'account_settings' }]`

Default

\[{"app":"sales"}]

app

string

required

The granular app access level

Values

global

sales

campaigns

projects

account\_settings

partnership

nova

admin

boolean

Whether the user has admin access or not

permission\_set\_id

string

The ID of the permission set

active\_flag

boolean

Whether the user is active or not. `false` = Not activated, `true` = Activated

Default

true

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update user details

![Copy link]()

Updates the properties of a user. Currently, only `active_flag` can be updated.

API v1

##### Cost

10

###### Request

PUT

/api/v1/users/{id}

###### Path parameters

id

integer

required

The ID of the user

###### Body parameters

application/json

active\_flag

boolean

required

Whether the user is active or not. `false` = Not activated, `true` = Activated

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