<!-- source: https://developers.pipedrive.com/docs/api/v1/OrganizationRelationships | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Organization relationships represent how different organizations are related to each other. See info on: ✓ Query/Path Parameters, ✓ PUT, DELETE Requests ✓ and More."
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

[Get all relationships for organization GET /api/v1/organizationRelationships](#getOrganizationRelationships)

[Get one organization relationship GET /api/v1/organizationRelationships/{id}](#getOrganizationRelationship)

[Create an organization relationship POST /api/v1/organizationRelationships](#addOrganizationRelationship)

[Update an organization relationship PUT /api/v1/organizationRelationships/{id}](#updateOrganizationRelationship)

[Delete an organization relationship DELETE /api/v1/organizationRelationships/{id}](#deleteOrganizationRelationship)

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

## OrganizationRelationships

Run in Postman

Organization relationships represent how different organizations are related to each other. The relationship can be hierarchical (parent-child companies) or lateral as defined by the `type` field - either `parent` or `related`.

#### Get all relationships for organization

![Copy link]()

Gets all of the relationships for a supplied organization ID.

API v1

##### Cost

20

###### Request

GET

/api/v1/organizationRelationships

###### Query parameters

org\_id

integer

required

The ID of the organization to get relationships for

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

#### Get one organization relationship

![Copy link]()

Finds and returns an organization relationship from its ID.

API v1

##### Cost

2

###### Request

GET

/api/v1/organizationRelationships/{id}

###### Path parameters

id

integer

required

The ID of the organization relationship

###### Query parameters

org\_id

integer

The ID of the base organization for the returned calculated values

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - ▶"related\_objects":{ ... }

#### Create an organization relationship

![Copy link]()

Creates and returns an organization relationship.

API v1

##### Cost

10

###### Request

POST

/api/v1/organizationRelationships

###### Body parameters

application/json

org\_id

integer

The ID of the base organization for the returned calculated values

type

string

required

The type of organization relationship

Values

parent

related

rel\_owner\_org\_id

integer

required

The owner of the relationship. If type is `parent`, then the owner is the parent and the linked organization is the daughter.

rel\_linked\_org\_id

integer

required

The linked organization in the relationship. If type is `parent`, then the linked organization is the daughter.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - ▶"related\_objects":{ ... }

#### Update an organization relationship

![Copy link]()

Updates and returns an organization relationship.

API v1

##### Cost

10

###### Request

PUT

/api/v1/organizationRelationships/{id}

###### Path parameters

id

integer

required

The ID of the organization relationship

###### Body parameters

application/json

org\_id

integer

The ID of the base organization for the returned calculated values

type

string

The type of organization relationship

Values

parent

related

rel\_owner\_org\_id

integer

The owner of this relationship. If type is `parent`, then the owner is the parent and the linked organization is the daughter.

rel\_linked\_org\_id

integer

The linked organization in this relationship. If type is `parent`, then the linked organization is the daughter.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }
  - ▶"related\_objects":{ ... }

#### Delete an organization relationship

![Copy link]()

Deletes an organization relationship and returns the deleted ID.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/organizationRelationships/{id}

###### Path parameters

id

integer

required

The ID of the organization relationship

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