<!-- source: https://developers.pipedrive.com/docs/api/v1/Channels | retrieved: 2026-12-03T17:52:42.053Z -->
---
description: "Use Pipedrive API integration with 'Channels.' View details for: ✓ Body/Path Parameters, ✓ Responses, ✓ POST/DELETE Requests ✓ and More."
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

[Add a channel POST /api/v1/channels](#addChannel)

[Receives an incoming message POST /api/v1/channels/messages/receive](#receiveMessage)

[Delete a conversation DELETE /api/v1/channels/{channel-id}/conversations/{conversation-id}](#deleteConversation)

[Delete a channel DELETE /api/v1/channels/{id}](#deleteChannel)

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

## Channels

Run in Postman

Channels API allows you to integrate your existing messaging channels into Pipedrive through [Messaging app extension](https://pipedrive.readme.io/docs/messaging-app-extension). It enables you to manage and interact with the channel’s conversations, participants and messages inside Pipedrive Messaging inbox: get the historical conversation, receive and send new messages. These endpoints are accessible only through **Messengers integration** OAuth scope together with Messaging manifest in building the [Messaging app extension](https://pipedrive.readme.io/docs/messaging-app-extension).

#### Add a channel

![Copy link]()

Adds a new messaging channel, only admins are able to register new channels. It will use the getConversations endpoint to fetch conversations, participants and messages afterward. To use the endpoint, you need to have **Messengers integration** OAuth scope enabled and the Messaging manifest ready for the [Messaging app extension](https://pipedrive.readme.io/docs/messaging-app-extension).

Deprecated endpoint

##### Cost

10

###### Request

POST

/api/v1/channels

###### Body parameters

application/json

name

string

required

The name of the channel

provider\_channel\_id

string

required

The channel ID

avatar\_url

string

The URL for an icon that represents your channel

Format

url

template\_support

boolean

If true, enables templates logic on UI. Requires getTemplates endpoint implemented. Find out more [here](https://pipedrive.readme.io/docs/implementing-messaging-app-extension).

provider\_type

string

It controls the icons (like the icon next to the conversation)

Default

other

Values

facebook

whatsapp

other

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Receives an incoming message

![Copy link]()

Adds a message to a conversation. To use the endpoint, you need to have **Messengers integration** OAuth scope enabled and the Messaging manifest ready for the [Messaging app extension](https://pipedrive.readme.io/docs/messaging-app-extension).

Deprecated endpoint

##### Cost

10

###### Request

POST

/api/v1/channels/messages/receive

###### Body parameters

application/json

id

string

required

The ID of the message

channel\_id

string

required

The channel ID as in the provider

sender\_id

string

required

The ID of the provider's user that sent the message

conversation\_id

string

required

The ID of the conversation

message

string

required

The body of the message

status

string

required

The status of the message

Values

sent

delivered

read

failed

created\_at

string

required

The date and time when the message was created in the provider, in UTC. Format: YYYY-MM-DD HH:MM

Format

date-time

reply\_by

string

The date and time when the message can no longer receive a reply, in UTC. Format: YYYY-MM-DD HH:MM

Format

date-time

conversation\_link

string

A URL that can open the conversation in the provider's side

Format

url

attachments

array

The list of attachments available in the message

id

string

required

The ID of the attachment

type

string

required

The mime-type of the attachment

name

string

The name of the attachment

size

number

The size of the attachment

url

string

required

A URL to the file

preview\_url

string

A URL to a preview picture of the file

link\_expires

boolean

If true, it will use the getMessageById endpoint for fetching updated attachment's urls. Find out more [here](https://pipedrive.readme.io/docs/implementing-messaging-app-extension)

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true
  - ▶"data":{ ... }

#### Delete a conversation

![Copy link]()

Deletes an existing conversation. To use the endpoint, you need to have **Messengers integration** OAuth scope enabled and the Messaging manifest ready for the [Messaging app extension](https://pipedrive.readme.io/docs/messaging-app-extension).

Deprecated endpoint

##### Cost

6

###### Request

DELETE

/api/v1/channels/{channel-id}/conversations/{conversation-id}

###### Path parameters

channel-id

string

required

The ID of the channel provided by the integration

conversation-id

string

required

The ID of the conversation provided by the integration

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true

#### Delete a channel

![Copy link]()

Deletes an existing messenger’s channel and all related entities (conversations and messages). To use the endpoint, you need to have **Messengers integration** OAuth scope enabled and the Messaging manifest ready for the [Messaging app extension](https://pipedrive.readme.io/docs/messaging-app-extension).

Deprecated endpoint

##### Cost

6

###### Request

DELETE

/api/v1/channels/{id}

###### Path parameters

id

string

required

The ID of the channel provided by the integration

###### Response

200

OK

![]()Expand all

![]()Copy code

-
  - "success":true

## Subscribe to Pipedrive’s Developer Newsletter

Your email address

Subscribe

We promise not to send you any marketing materials or spam, just developer news.