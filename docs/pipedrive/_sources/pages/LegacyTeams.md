<!-- source: https://developers.pipedrive.com/docs/api/v1/LegacyTeams | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Legacy teams allow you to form groups of users within the organization. See details on: ✓ Teams API Endpoints, ✓ Get Requests, ✓ Query Params ✓ and More."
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

[Get all teams GET /api/v1/legacyTeams](#getTeams)

[Get a single team GET /api/v1/legacyTeams/{id}](#getTeam)

[Get all users in a team GET /api/v1/legacyTeams/{id}/users](#getTeamUsers)

[Get all teams of a user GET /api/v1/legacyTeams/user/{id}](#getUserTeams)

[Add a new team POST /api/v1/legacyTeams](#addTeam)

[Add users to a team POST /api/v1/legacyTeams/{id}/users](#addTeamUser)

[Update a team PUT /api/v1/legacyTeams/{id}](#updateTeam)

[Delete users from a team DELETE /api/v1/legacyTeams/{id}/users](#deleteTeamUser)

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

## LegacyTeams

Run in Postman

Legacy teams allow you to form groups of users within the organization for more efficient management. Previously Legacy Teams were called Teams and occupied the `v1/teams*` path. The current functionality is available at the `v1/legacyTeams*` path. The functionality and [OAuth scopes](https://pipedrive.readme.io/docs/marketplace-scopes-and-permissions-explanations) of all the Teams API endpoints remain the same.

#### Get all teams

![Copy link]()

Returns data about teams within the company.

API v1

##### Cost

20

###### Request

GET

/api/v1/legacyTeams

###### Query parameters

order\_by

string

The field name to sort returned teams by

Default

id

Values

id

name

manager\_id

active\_flag

skip\_users

number

When enabled, the teams will not include IDs of member users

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

#### Get a single team

![Copy link]()

Returns data about a specific team.

API v1

##### Cost

2

###### Request

GET

/api/v1/legacyTeams/{id}

###### Path parameters

id

integer

required

The ID of the team

###### Query parameters

skip\_users

number

When enabled, the teams will not include IDs of member users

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
  - ▶"data":{ ... }

#### Get all users in a team

![Copy link]()

Returns a list of all user IDs within a team.

API v1

##### Cost

20

###### Request

GET

/api/v1/legacyTeams/{id}/users

###### Path parameters

id

integer

required

The ID of the team

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get all teams of a user

![Copy link]()

Returns data about all teams which have the specified user as a member.

API v1

##### Cost

20

###### Request

GET

/api/v1/legacyTeams/user/{id}

###### Path parameters

id

integer

required

The ID of the user

###### Query parameters

order\_by

string

The field name to sort returned teams by

Default

id

Values

id

name

manager\_id

active\_flag

skip\_users

number

When enabled, the teams will not include IDs of member users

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

#### Add a new team

![Copy link]()

Adds a new team to the company and returns the created object.

API v1

##### Cost

10

###### Request

POST

/api/v1/legacyTeams

###### Body parameters

application/json

name

string

required

The team name

description

string

The team description

manager\_id

integer

required

The team manager ID

users

array

The list of user IDs

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add users to a team

![Copy link]()

Adds users to an existing team.

API v1

##### Cost

10

###### Request

POST

/api/v1/legacyTeams/{id}/users

###### Path parameters

id

integer

required

The ID of the team

###### Body parameters

application/json

users

array

required

The list of user IDs

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Update a team

![Copy link]()

Updates an existing team and returns the updated object.

API v1

##### Cost

10

###### Request

PUT

/api/v1/legacyTeams/{id}

###### Path parameters

id

integer

required

The ID of the team

###### Body parameters

application/json

name

string

The team name

description

string

The team description

manager\_id

integer

The team manager ID

users

array

The list of user IDs

active\_flag

Flag that indicates whether the team is active

Values

0

1

deleted\_flag

Flag that indicates whether the team is deleted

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
  - ▶"data":{ ... }

#### Delete users from a team

![Copy link]()

Deletes users from an existing team.

API v1

##### Cost

10

###### Request

DELETE

/api/v1/legacyTeams/{id}/users

###### Path parameters

id

integer

required

The ID of the team

###### Body parameters

application/json

users

array

required

The list of user IDs

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.