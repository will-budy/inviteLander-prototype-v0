<!-- source: https://developers.pipedrive.com/docs/api/v1/Roles | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Roles dictate what other users have access to. See references for: ✓ List Role Assignments/Settings, ✓ Pipeline Visibility, ✓ Start/Limit Integers ✓ and More."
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

[Get all roles GET /api/v1/roles](#getRoles)

[Get one role GET /api/v1/roles/{id}](#getRole)

[List role assignments GET /api/v1/roles/{id}/assignments](#getRoleAssignments)

[List pipeline visibility for a role GET /api/v1/roles/{id}/pipelines](#getRolePipelines)

[List role settings GET /api/v1/roles/{id}/settings](#getRoleSettings)

[Add a role POST /api/v1/roles](#addRole)

[Add role assignment POST /api/v1/roles/{id}/assignments](#addRoleAssignment)

[Add or update role setting POST /api/v1/roles/{id}/settings](#addOrUpdateRoleSetting)

[Update role details PUT /api/v1/roles/{id}](#updateRole)

[Update pipeline visibility for a role PUT /api/v1/roles/{id}/pipelines](#updateRolePipelines)

[Delete a role DELETE /api/v1/roles/{id}](#deleteRole)

[Delete a role assignment DELETE /api/v1/roles/{id}/assignments](#deleteRoleAssignment)

[Stages](https://developers.pipedrive.com/docs/api/v1/Stages)

[Tasks](https://developers.pipedrive.com/docs/api/v1/Tasks)

[User connections](https://developers.pipedrive.com/docs/api/v1/UserConnections)

[Users](https://developers.pipedrive.com/docs/api/v1/Users)

[User settings](https://developers.pipedrive.com/docs/api/v1/UserSettings)

[Webhooks](https://developers.pipedrive.com/docs/api/v1/Webhooks)

## Roles

Run in Postman

Roles are a part of the Visibility groups’ feature that allow the admin user to categorize other users and dictate what items they will be allowed access to see.

#### Get all roles

![Copy link]()

Returns all the roles within the company.

API v1

##### Cost

20

###### Request

GET

/api/v1/roles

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

#### Get one role

![Copy link]()

Returns the details of a specific role.

API v1

##### Cost

2

###### Request

GET

/api/v1/roles/{id}

###### Path parameters

id

integer

required

The ID of the role

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - ▶"additional\_data":{ ... }

#### List role assignments

![Copy link]()

Returns all users assigned to a role.

API v1

##### Cost

10

###### Request

GET

/api/v1/roles/{id}/assignments

###### Path parameters

id

integer

required

The ID of the role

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

#### List pipeline visibility for a role

![Copy link]()

Returns the list of either visible or hidden pipeline IDs for a specific role. For more information on pipeline visibility, please refer to the [Visibility groups article](https://support.pipedrive.com/en/article/visibility-groups).

API v1

##### Cost

20

###### Request

GET

/api/v1/roles/{id}/pipelines

###### Path parameters

id

integer

required

The ID of the role

###### Query parameters

visible

boolean

Whether to return the visible or hidden pipelines for the role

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

#### List role settings

![Copy link]()

Returns the visibility settings of a specific role.

API v1

##### Cost

20

###### Request

GET

/api/v1/roles/{id}/settings

###### Path parameters

id

integer

required

The ID of the role

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a role

![Copy link]()

Adds a new role.

API v1

##### Cost

10

###### Request

POST

/api/v1/roles

###### Body parameters

application/json

name

string

required

The name of the role

parent\_role\_id

integer

The ID of the parent role

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add role assignment

![Copy link]()

Assigns a user to a role.

API v1

##### Cost

10

###### Request

POST

/api/v1/roles/{id}/assignments

###### Path parameters

id

integer

required

The ID of the role

###### Body parameters

application/json

user\_id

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

#### Add or update role setting

![Copy link]()

Adds or updates the visibility setting for a role.

API v1

##### Cost

10

###### Request

POST

/api/v1/roles/{id}/settings

###### Path parameters

id

integer

required

The ID of the role

###### Body parameters

application/json

setting\_key

string

required

Values

deal\_default\_visibility

lead\_default\_visibility

org\_default\_visibility

person\_default\_visibility

product\_default\_visibility

value

integer

required

Possible values for the `default_visibility` setting depending on the subscription plan:  

**Light / Growth and Professional plans**

| **Value** | **Description** |
| --- | --- |
| `1` | Owner & Followers |
| `3` | Entire company |  
**Premium / Ultimate plan**

| **Value** | **Description** |
| --- | --- |
| `1` | Owner only |
| `3` | Owner's visibility group |
| `5` | Owner's visibility group and sub-groups |
| `7` | Entire company |  
Read more about visibility groups [here](https://support.pipedrive.com/en/article/visibility-groups).

Values

1

3

5

7

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update role details

![Copy link]()

Updates the parent role and/or the name of a specific role.

API v1

##### Cost

10

###### Request

PUT

/api/v1/roles/{id}

###### Path parameters

id

integer

required

The ID of the role

###### Body parameters

application/json

parent\_role\_id

integer

The ID of the parent role

name

string

The name of the role

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update pipeline visibility for a role

![Copy link]()

Updates the specified pipelines to be visible and/or hidden for a specific role. For more information on pipeline visibility, please refer to the [Visibility groups article](https://support.pipedrive.com/en/article/visibility-groups).

API v1

##### Cost

10

###### Request

PUT

/api/v1/roles/{id}/pipelines

###### Path parameters

id

integer

required

The ID of the role

###### Body parameters

application/json

visible\_pipeline\_ids

object

required

The pipeline IDs to make the pipelines visible (add) and/or hidden (remove) for the specified role. It requires the following JSON structure: `{ "add": "[1]", "remove": "[3, 4]" }`.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a role

![Copy link]()

Marks a role as deleted.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/roles/{id}

###### Path parameters

id

integer

required

The ID of the role

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a role assignment

![Copy link]()

Removes the assigned user from a role and adds to the default role.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/roles/{id}/assignments

###### Path parameters

id

integer

required

The ID of the role

###### Body parameters

application/json

user\_id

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

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.