<!-- source: https://developers.pipedrive.com/docs/api/v1/Products | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Products represent your goods or services. Explore: ✓ Product GET, POST, PUT, DELETE Requests, ✓ Path and Query Params, ✓ Strings/Arrays ✓ and More."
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

[Get all products GET /api/v2/products](#getProducts)

[Get one product GET /api/v2/products/{id}](#getProduct)

[Get deals where a product is attached to GET /api/v1/products/{id}/deals](#getProductDeals)

[List files attached to a product GET /api/v1/products/{id}/files](#getProductFiles)

[List followers of a product GET /api/v2/products/{id}/followers](#getProductFollowers)

[List followers changelog of a product GET /api/v2/products/{id}/followers/changelog](#getProductFollowersChangelog)

[Get image of a product GET /api/v2/products/{id}/images](#getProductImage)

[List permitted users GET /api/v1/products/{id}/permittedUsers](#getProductUsers)

[Get all product variations GET /api/v2/products/{id}/variations](#getProductVariations)

[Search products GET /api/v2/products/search](#searchProducts)

[Add a product POST /api/v2/products](#addProduct)

[Duplicate a product POST /api/v2/products/{id}/duplicate](#duplicateProduct)

[Add a follower to a product POST /api/v2/products/{id}/followers](#addProductFollower)

[Upload an image for a product POST /api/v2/products/{id}/images](#uploadProductImage)

[Add a product variation POST /api/v2/products/{id}/variations](#addProductVariation)

[Update an image for a product PUT /api/v2/products/{id}/images](#updateProductImage)

[Update a product PATCH /api/v2/products/{id}](#updateProduct)

[Update a product variation PATCH /api/v2/products/{id}/variations/{product\_variation\_id}](#updateProductVariation)

[Delete a product DELETE /api/v2/products/{id}](#deleteProduct)

[Delete a follower from a product DELETE /api/v2/products/{id}/followers/{follower\_id}](#deleteProductFollower)

[Delete an image of a product DELETE /api/v2/products/{id}/images](#deleteProductImage)

[Delete a product variation DELETE /api/v2/products/{id}/variations/{product\_variation\_id}](#deleteProductVariation)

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

## Products

Run in Postman

Products are the goods or services you are dealing with. Each product can have N different price points - firstly, each product can have a price in N different currencies, and secondly, each product can have N variations of itself, each having N prices in different currencies. Note that only one price per variation per currency is supported. Products can be instantiated to deals. In the context of instatiation, a custom price, quantity, duration and discount can be applied.

#### Get all products

![Copy link]()

Returns data about all products.

API v2

##### Cost

10

###### Request

GET

/api/v2/products

###### Query parameters

owner\_id

integer

If supplied, only products owned by the given user will be returned

ids

array

Optional comma separated array of up to 100 entity ids to fetch. If filter\_id is provided, this is ignored. If any of the requested entities do not exist or are not visible, they are not included in the response.

custom\_fields

array

Optional comma separated string array of custom fields keys to include. If you are only interested in a particular set of custom fields, please use this parameter for faster results and smaller response.  
A maximum of 15 keys is allowed.

filter\_id

integer

The ID of the filter to use

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 500 is allowed.

sort\_by

string

The field to sort by. Supported fields: `id`, `name`, `add_time`, `update_time`.

Default

id

Values

id

name

add\_time

update\_time

sort\_direction

string

The sorting direction. Supported values: `asc`, `desc`.

Default

asc

Values

asc

desc

updated\_since

string

If set, only products with an `update_time` later than or equal to this time are returned. In RFC3339 format, e.g. 2025-01-01T10:20:00Z.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Get one product

![Copy link]()

Returns data about a specific product.

API v2

##### Cost

1

###### Request

GET

/api/v2/products/{id}

###### Path parameters

id

integer

required

The ID of the product

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Get deals where a product is attached to

![Copy link]()

Returns data about deals that have a product attached to it.

API v1

##### Cost

20

###### Request

GET

/api/v1/products/{id}/deals

###### Path parameters

id

integer

required

The ID of the product

###### Query parameters

start

integer

Pagination start

Default

0

limit

integer

Items shown per page

status

string

Only fetch deals with a specific status. If omitted, all not deleted deals are returned. If set to deleted, deals that have been deleted up to 30 days ago will be included.

Default

all\_not\_deleted

Values

open

won

lost

deleted

all\_not\_deleted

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

#### List files attached to a product

![Copy link]()

Lists files associated with a product.

API v1

##### Cost

20

###### Request

GET

/api/v1/products/{id}/files

###### Path parameters

id

integer

required

The ID of the product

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

#### List followers of a product

![Copy link]()

Lists users who are following the product.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

10

###### Request

GET

/api/v2/products/{id}/followers

###### Path parameters

id

integer

required

The ID of the product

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

#### List followers changelog of a product

![Copy link]()

Lists changelogs about users have followed the product.

API v2

##### Cost

10

###### Request

GET

/api/v2/products/{id}/followers/changelog

###### Path parameters

id

integer

required

The ID of the product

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

#### Get image of a product

![Copy link]()

Retrieves the image of a product. The public URL has a limited lifetime of 7 days.

API v2

##### Cost

10

###### Request

GET

/api/v2/products/{id}/images

###### Path parameters

id

integer

required

The ID of the product

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### List permitted users

![Copy link]()

Lists users permitted to access a product.

API v1

##### Cost

10

###### Request

GET

/api/v1/products/{id}/permittedUsers

###### Path parameters

id

integer

required

The ID of the product

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]

#### Get all product variations

![Copy link]()

Returns data about all product variations.

API v2

##### Cost

10

###### Request

GET

/api/v2/products/{id}/variations

###### Path parameters

id

integer

required

The ID of the product

###### Query parameters

cursor

string

For pagination, the marker (an opaque string value) representing the first item on the next page

limit

integer

For pagination, the limit of entries to be returned. If not provided, 100 items will be returned. Please note that a maximum value of 500 is allowed.

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":\[ ... ]
  - ▶"additional\_data":{ ... }

#### Search products

![Copy link]()

Searches all products by name, code and/or custom fields. This endpoint is a wrapper of [/v1/itemSearch](https://developers.pipedrive.com/docs/api/v1/ItemSearch#searchItem) with a narrower OAuth scope.

API v2

##### Cost

20

###### Request

GET

/api/v2/products/search

###### Query parameters

term

string

required

The search term to look for. Minimum 2 characters (or 1 if using `exact_match`). Please note that the search term has to be URL encoded.

fields

array

A comma-separated string array. The fields to perform the search from. Defaults to all of them. Only the following custom field types are searchable: `address`, `varchar`, `text`, `varchar_auto`, `double`, `monetary` and `phone`. Read more about searching by custom fields [here](https://support.pipedrive.com/en/article/search-finding-what-you-need#searching-by-custom-fields).

Values

code

custom\_fields

name

exact\_match

boolean

When enabled, only full exact matches against the given term are returned. It is **not** case sensitive.

include\_fields

array

Supports including optional fields in the results which are not provided by default

Values

product.price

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

#### Add a product

![Copy link]()

Adds a new product to the Products inventory. For more information, see the tutorial for [adding a product](https://pipedrive.readme.io/docs/adding-a-product).

API v2

##### Cost

5

###### Request

POST

/api/v2/products

###### Body parameters

application/json

name

string

required

The name of the product. Cannot be an empty string

code

string

The product code

description

string

The product description

unit

string

The unit in which this product is sold

tax

number

The tax percentage

Default

0

category

number

The category of the product

owner\_id

integer

The ID of the user who will be marked as the owner of this product. When omitted, the authorized user ID will be used

is\_linkable

boolean

Whether this product can be added to a deal or not

Default

true

visible\_to

number

The visibility of the product. If omitted, the visibility will be set to the default visibility setting of this item type for the authorized user. Read more about visibility groups [here](https://support.pipedrive.com/en/article/visibility-groups).

#### Light / Growth and Professional plans

| Value | Description |
| --- | --- |
| `1` | Owner & followers |
| `3` | Entire company |

#### Premium / Ultimate plan

| Value | Description |
| --- | --- |
| `1` | Owner only |
| `3` | Owner's visibility group |
| `5` | Owner's visibility group and sub-groups |
| `7` | Entire company |

Values

1

3

5

7

prices

array

The prices of the product in different currencies. Note that there can only be one price per product per currency. When `prices` is omitted altogether, a default price of 0 and the user's default currency will be assigned.

price

number

required

The price of the product

cost

number

The cost of the product

currency

string

required

The currency of the price

direct\_cost

number

The direct cost of the product

notes

string

The notes about the price

custom\_fields

object

An object where each key represents a custom field. All custom fields are referenced as randomly generated 40-character hashes. To clear a custom field value, set it to `null`. For multi-option fields (field type `set`), use `null` to clear the selection — sending an empty array `[]` is not supported and will result in a validation error.

billing\_frequency

string

Only available in Growth and above plans

How often a customer is billed for access to a service or product

Default

one-time

Values

one-time

annually

semi-annually

quarterly

monthly

weekly

billing\_frequency\_cycles

integer

Only available in Growth and above plans

The number of times the billing frequency repeats for a product in a deal

When `billing_frequency` is set to `one-time`, this field must be `null`

When `billing_frequency` is set to `weekly`, this field cannot be `null`

For all the other values of `billing_frequency`, `null` represents a product billed indefinitely

Must be a positive integer less or equal to 208

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Duplicate a product

![Copy link]()

Creates a duplicate of an existing product including all variations, prices, and custom fields.

API v2

##### Cost

5

###### Request

POST

/api/v2/products/{id}/duplicate

###### Path parameters

id

integer

required

The ID of the product

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a follower to a product

![Copy link]()

Adds a user as a follower to the product.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

5

###### Request

POST

/api/v2/products/{id}/followers

###### Path parameters

id

integer

required

The ID of the product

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

#### Upload an image for a product

![Copy link]()

Uploads an image for a product.

API v2

##### Cost

20

###### Request

POST

/api/v2/products/{id}/images

###### Path parameters

id

integer

required

The ID of the product

###### Body parameters

multipart/form-data

data

string

required

One image supplied in the multipart/form-data encoding

Format

binary

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Add a product variation

![Copy link]()

Adds a new product variation.

API v2

##### Cost

5

###### Request

POST

/api/v2/products/{id}/variations

###### Path parameters

id

integer

required

The ID of the product

###### Body parameters

application/json

name

string

required

The name of the product variation. The maximum length is 255 characters.

prices

array

Array of prices of the product variation. When prices is omitted altogether, a default price of 0, a default cost of 0, a default direct\_cost of 0 and the user's default currency will be assigned.

price

number

required

The price of the product variation

cost

number

The cost of the product variation

currency

string

required

The currency of the price

direct\_cost

number

The direct cost of the product variation

notes

string

The notes about the price

###### Response

201

Created

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update an image for a product

![Copy link]()

Updates the image of a product.

API v2

##### Cost

20

###### Request

PUT

/api/v2/products/{id}/images

###### Path parameters

id

integer

required

The ID of the product

###### Body parameters

multipart/form-data

data

string

required

One image supplied in the multipart/form-data encoding

Format

binary

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a product

![Copy link]()

Updates product data.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/products/{id}

###### Path parameters

id

integer

required

The ID of the product

###### Body parameters

application/json

name

string

The name of the product. Cannot be an empty string

code

string

The product code

description

string

The product description

unit

string

The unit in which this product is sold

tax

number

The tax percentage

Default

0

category

number

The category of the product

owner\_id

integer

The ID of the user who will be marked as the owner of this product. When omitted, the authorized user ID will be used

is\_linkable

boolean

Whether this product can be added to a deal or not

Default

true

visible\_to

number

The visibility of the product. If omitted, the visibility will be set to the default visibility setting of this item type for the authorized user. Read more about visibility groups [here](https://support.pipedrive.com/en/article/visibility-groups).

#### Light / Growth and Professional plans

| Value | Description |
| --- | --- |
| `1` | Owner & followers |
| `3` | Entire company |

#### Premium / Ultimate plan

| Value | Description |
| --- | --- |
| `1` | Owner only |
| `3` | Owner's visibility group |
| `5` | Owner's visibility group and sub-groups |
| `7` | Entire company |

Values

1

3

5

7

prices

array

The prices of the product in different currencies. Note that there can only be one price per product per currency. When `prices` is omitted altogether, a default price of 0 and the user's default currency will be assigned.

price

number

required

The price of the product

cost

number

The cost of the product

currency

string

required

The currency of the price

direct\_cost

number

The direct cost of the product

notes

string

The notes about the price

custom\_fields

object

An object where each key represents a custom field. All custom fields are referenced as randomly generated 40-character hashes. To clear a custom field value, set it to `null`. For multi-option fields (field type `set`), use `null` to clear the selection — sending an empty array `[]` is not supported and will result in a validation error.

billing\_frequency

string

Only available in Growth and above plans

How often a customer is billed for access to a service or product

Values

one-time

annually

semi-annually

quarterly

monthly

weekly

billing\_frequency\_cycles

integer

Only available in Growth and above plans

The number of times the billing frequency repeats for a product in a deal

When `billing_frequency` is set to `one-time`, this field must be `null`

When `billing_frequency` is set to `weekly`, this field cannot be `null`

For all the other values of `billing_frequency`, `null` represents a product billed indefinitely

Must be a positive integer less or equal to 208

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Update a product variation

![Copy link]()

Updates product variation data.

API v2

##### Cost

5

###### Request

PATCH

/api/v2/products/{id}/variations/{product\_variation\_id}

###### Path parameters

id

integer

required

The ID of the product

product\_variation\_id

integer

required

The ID of the product variation

###### Body parameters

application/json

name

string

The name of the product variation. The maximum length is 255 characters.

prices

array

Array of prices of the product variation. When prices is omitted altogether, a default price of 0, a default cost of 0, a default direct\_cost of 0 and the user's default currency will be assigned.

price

number

required

The price of the product variation

cost

number

The cost of the product variation

currency

string

required

The currency of the price

direct\_cost

number

The direct cost of the product variation

notes

string

The notes about the price

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a product

![Copy link]()

Marks a product as deleted. After 30 days, the product will be permanently deleted.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/products/{id}

###### Path parameters

id

integer

required

The ID of the product

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a follower from a product

![Copy link]()

Deletes a user follower from the product.

[View quick guide: /v1 to /v2 migration](https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide)

API v1API v2

##### Cost

3

###### Request

DELETE

/api/v2/products/{id}/followers/{follower\_id}

###### Path parameters

id

integer

required

The ID of the product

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

#### Delete an image of a product

![Copy link]()

Deletes the image of a product.

API v2

##### Cost

6

###### Request

DELETE

/api/v2/products/{id}/images

###### Path parameters

id

integer

required

The ID of the product

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a product variation

![Copy link]()

Deletes a product variation.

API v2

##### Cost

3

###### Request

DELETE

/api/v2/products/{id}/variations/{product\_variation\_id}

###### Path parameters

id

integer

required

The ID of the product

product\_variation\_id

integer

required

The ID of the product variation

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