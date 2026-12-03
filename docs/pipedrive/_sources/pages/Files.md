<!-- source: https://developers.pipedrive.com/docs/api/v1/Files | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "View and reference details on 'Files' endpoints: ✓ URL Endpoint Query/Path Parameters, ✓ Responses, ✓ GET, POST, PUT, DELETE Requests ✓ and More."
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

[Get all files GET /api/v1/files](#getFiles)

[Get one file GET /api/v1/files/{id}](#getFile)

[Download one file GET /api/v1/files/{id}/download](#downloadFile)

[Add file POST /api/v1/files](#addFile)

[Create a remote file and link it to an item POST /api/v1/files/remote](#addFileAndLinkIt)

[Link a remote file to an item POST /api/v1/files/remoteLink](#linkFileToItem)

[Update file details PUT /api/v1/files/{id}](#updateFile)

[Delete a file DELETE /api/v1/files/{id}](#deleteFile)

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

## Files

Run in Postman

Files are documents of any kind (images, spreadsheets, text files, etc.) that are uploaded to Pipedrive, and usually associated with a particular deal, person, organization, product, note or activity. Remote files can only be associated with a particular deal, person or organization. Note that the API currently does not support downloading files although it lets you retrieve a file’s meta-info along with a URL which can be used to download the file by using a standard HTTP GET request.

#### Get all files

![Copy link]()

Returns data about all files.

API v1

##### Cost

20

###### Request

GET

/api/v1/files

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

#### Get one file

![Copy link]()

Returns data about a specific file.

API v1

##### Cost

2

###### Request

GET

/api/v1/files/{id}

###### Path parameters

id

integer

required

The ID of the file

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Download one file

![Copy link]()

Initializes a file download.

API v1

##### Cost

20

###### Request

GET

/api/v1/files/{id}/download

###### Path parameters

id

integer

required

The ID of the file

###### Response

200

OK

#### Add file

![Copy link]()

Lets you upload a file and associate it with a deal, person, organization, activity, product or lead. For more information, see the tutorial for [adding a file](https://pipedrive.readme.io/docs/adding-a-file).

API v1

##### Cost

10

###### Request

POST

/api/v1/files

###### Body parameters

multipart/form-data

file

string

required

A single file, supplied in the multipart/form-data encoding and contained within the given boundaries

Format

binary

deal\_id

integer

The ID of the deal to associate file(s) with

person\_id

integer

The ID of the person to associate file(s) with

org\_id

integer

The ID of the organization to associate file(s) with

product\_id

integer

The ID of the product to associate file(s) with

activity\_id

integer

The ID of the activity to associate file(s) with

lead\_id

string

The ID of the lead to associate file(s) with

Format

uuid

project\_id

integer

The ID of the project to associate file(s) with

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Create a remote file and link it to an item

![Copy link]()

Creates a new empty file in the remote location (`googledrive`) that will be linked to the item you supply. For more information, see the tutorial for [adding a remote file](https://pipedrive.readme.io/docs/adding-a-remote-file).

API v1

##### Cost

10

###### Request

POST

/api/v1/files/remote

###### Body parameters

application/x-www-form-urlencoded

file\_type

string

required

The file type

Values

gdoc

gslides

gsheet

gform

gdraw

title

string

required

The title of the file

item\_type

string

required

The item type

Values

deal

organization

person

item\_id

integer

required

The ID of the item to associate the file with

remote\_location

string

required

The location type to send the file to. Only `googledrive` is supported at the moment.

Values

googledrive

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Link a remote file to an item

![Copy link]()

Links an existing remote file (`googledrive`) to the item you supply. For more information, see the tutorial for [adding a remote file](https://pipedrive.readme.io/docs/adding-a-remote-file).

API v1

##### Cost

10

###### Request

POST

/api/v1/files/remoteLink

###### Body parameters

application/x-www-form-urlencoded

item\_type

string

required

The item type

Values

deal

organization

person

item\_id

integer

required

The ID of the item to associate the file with

remote\_id

string

required

The remote item ID

remote\_location

string

required

The location type to send the file to. Only `googledrive` is supported at the moment.

Values

googledrive

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update file details

![Copy link]()

Updates the properties of a file.

API v1

##### Cost

10

###### Request

PUT

/api/v1/files/{id}

###### Path parameters

id

integer

required

The ID of the file

###### Body parameters

application/x-www-form-urlencoded

name

string

The visible name of the file

description

string

The description of the file

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a file

![Copy link]()

Marks a file as deleted. After 30 days, the file will be permanently deleted.

API v1

##### Cost

6

###### Request

DELETE

/api/v1/files/{id}

###### Path parameters

id

integer

required

The ID of the file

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