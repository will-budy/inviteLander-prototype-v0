---
updatedAt: 2026-05-04T08:42:06.000Z
agentTools:
  projectIndex: https://pipedrive.readme.io/llms.txt
---

# Scopes and permission explanations

Every time you create an app for the Pipedrive Marketplace, you'll need to determine what kind of user-related data you need access to. We use scopes for that.

**Scopes** are used to limit an app's access to user-related data and they'll let you specify exactly what kind of access you need.

On the other hand, it's also important for the user to know exactly what the app can and cannot do with the data in their Pipedrive account. Once a user permits access to their data, each scope will define the endpoints the app has access to.

<Callout icon="🚧" theme="warn">
  The user has the option to **either accept or deny all scopes**. Because of this, it's a good idea to **build apps that only request scopes that are absolutely necessary** for your particular use case.
</Callout>

<Callout icon="📘" theme="info">
  If you need to **change the scopes** of an already existing app, be sure to read more about how it can affect your app's users [here](https://pipedrive.readme.io/docs/marketplace-updating-the-existing-app#changing-the-scopes).
</Callout>

<hr />

## List of scopes

<hr />

Here's our mapping of API endpoints to access scopes:

<Table align={["left","left","left"]}>
  <thead>
    <tr>
      <th> 	
        Scope
      </th>

      <th>
        Name in Developer Hub with description
      </th>

      <th>
        Endpoints grouped under this scope
      </th>
    </tr>
  </thead>

  <tbody>
    <tr>
      <td>
        base
      </td>

      <td>
        **Access to basic information** Read the settings of the authorized user and currencies in an account. :warning: _This is the default permission that is always enabled for all apps._
      </td>

      <td>
        GET /users/me<br />
        GET /userConnections<br />
        GET /userSettings<br />
        GET /currencies<br />
      </td>
    </tr>

    <tr>
      <td>
        deals:read
      </td>

      <td>
        **Deals: Read only** Read most of the data about deals and related entities - deal fields, products, followers, participants; all notes, files, filters, pipelines, stages, and statistics. Does not include access to activities (except the last and next activity related to a deal).
      </td>

      <td>
        GET /deals/products<br />
        GET /deals/search<br />
        GET /deals/timeline<br />
        GET /deals/timeline/archived<br />
        GET /deals/\{id}<br />
        GET /deals<br />
        GET /deals/collection<br />
        GET /deals/archived<br />
        GET /dealFields<br />
        GET /dealFields/\{id} (API v1)<br />
        GET /dealFields/\{fieldCode} (API v2)<br />
        GET /deals/\{id}/files<br />
        GET /deals/\{id}/participantsChangelog<br />
        GET /persons/\{id}/deals<br />
        GET /pipelines/\{id}/deals<br />
        GET /pipelines/\{id}/conversion_statistics<br />
        GET /pipelines/\{id}/movement_statistics<br />
        GET /products/\{id}/deals<br />
        GET /notes<br />
        GET /notes/\{id}<br />
        GET /notes/\{id}/comments<br />
        GET /notes/\{id}/comments/\{commentId}<br />
        GET /noteFields<br />
        GET /deals/\{id}/followers<br />
        GET /deals/\{id}/followers/changelog<br />
        GET /deals/\{id}/permittedUsers<br />
        GET /files<br />
        GET /files/\{id}<br />
        GET /files/\{id}/download<br />
        GET /deals/\{id}/participants<br />
        GET /stages<br />
        GET /stages/\{id}<br />
        GET /stages/\{id}/deals<br />
        GET /pipelines<br />
        GET /pipelines/\{id}<br />
        GET /filters<br />
        GET /filters/\{id}<br />
        GET /filters/helpers<br />
        GET /organizations/\{id}/deals<br />
        GET /deals/summary<br />
        GET /deals/summary/archived<br />
        GET /subscriptions/\{id}<br />
        GET /subscriptions/find/\{id}<br />
        GET /subscriptions/\{id}/payments<br />
        GET /deals/\{id}/discounts<br />
        GET /deals/\{id}/discounts/\{id}<br />
        GET /deals/\{id}/convert/status/\{conversion_id}<br />
        GET /deals/installments<br />
      </td>
    </tr>

    <tr>
      <td>
        deals:full
      </td>

      <td>
        **Deals: Full access** Create, read, update and delete deals, its participants and followers; all files, notes, and filters. It also includes read access to deal fields, pipelines, stages, and statistics. Does not include access to activities (except the last and next activity related to a deal).
      </td>

      <td>
        POST /deals<br />
        POST /deals/\{id}/duplicate<br />
        PUT /deals/\{id}<br />
        PUT /deals/\{id}/merge<br />
        PATCH /deals/\{id}<br />
        DELETE /deals/\{id}<br />
        POST /files/remote<br />
        POST /files/remoteLink<br />
        POST /deals/\{id}/followers<br />
        POST /deals/\{id}/products<br />
        POST /deals/\{id}/products/bulk<br />
        DELETE /deals/\{id}/products<br />
        DELETE /deals/\{id}/products/\{product_attachment_id}<br />
        PUT /deals/\{id}/products/\{product_attachment_id}<br />
        PATCH /deals/\{id}/products/\{product_attachment_id}<br />
        POST /notes<br />
        PUT /notes/\{id}<br />
        DELETE /notes/\{id}<br />
        POST /files<br />
        POST /notes/\{id}/comments<br />
        PUT /notes/\{id}/comments/\{commentId}<br />
        DELETE /notes/\{id}/comments/\{commentId}<br />
        POST /files<br />
        PUT /files/\{id}<br />
        DELETE /files/\{id}<br />
        POST /deals/\{id}/participants<br />
        POST /filters<br />
        PUT /filters/\{id}<br />
        DELETE /filters<br />
        DELETE /filters/\{id}<br />
        GET /deals/collection<br />
        GET /deals/products<br />
        GET /deals/search<br />
        GET /deals/summary<br />
        GET /deals/summary/archived<br />
        GET /deals/timeline<br />
        GET /deals/timeline/archived<br />
        GET /deals/\{id}<br />
        GET /deals<br />
        GET /deals/archived<br />
        GET /dealFields<br />
        GET /dealFields/\{id} (API v1)<br />
        GET /dealFields/\{fieldCode} (API v2)<br />
        GET /deals/\{id}/files<br />
        GET /deals/\{id}/participantsChangelog<br />
        GET /persons/\{id}/deals<br />
        GET /pipelines/\{id}/deals<br />
        GET /pipelines/\{id}/conversion_statistics<br />
        GET /pipelines/\{id}/movement_statistics<br />
        GET /products/\{id}/deals<br />
        GET /notes<br />
        GET /notes/\{id}<br />
        GET /notes/\{id}/comments<br />
        GET /notes/\{id}/comments/\{commentId}<br />
        GET /noteFields<br />
        GET /deals/\{id}/followers<br />
        GET /deals/\{id}/followers/changelog<br />
        GET /deals/\{id}/permittedUsers<br />
        GET /files<br />
        GET /files/\{id}<br />
        GET /files/\{id}/download<br />
        GET /deals/\{id}/participants<br />
        GET /stages<br />
        GET /stages/\{id}<br />
        GET /stages/\{id}/deals<br />
        GET /pipelines<br />
        GET /pipelines/\{id}<br />
        GET /filters<br />
        GET /filters/\{id}<br />
        GET /filters/helpers<br />
        GET /organizations/\{id}/deals<br />
        GET /subscriptions/\{id}<br />
        GET /subscriptions/find/\{id}<br />
        GET /subscriptions/\{id}/payments<br />
        GET /deals/\{id}/discounts<br />
        GET /deals/\{id}/discounts/\{id}<br />
        POST /deals/\{id}/discounts<br />
        PATCH /deals/\{id}/discounts/\{id}<br />
        DELETE /deals/\{id}/discounts/\{id}<br />
        DELETE /subscriptions/\{id}<br />
        POST /subscriptions/installment<br />
        POST /subscriptions/recurring<br />
        PUT /subscriptions/installment/\{id}<br />
        PUT /subscriptions/recurring/\{id}<br />
        PUT /subscriptions/recurring/\{id}/cancel<br />
        DELETE /deals/\{id}/followers/\{id}<br />
        DELETE /deals/\{id}/participants/\{id}<br />
        POST /deals/\{id}/convert/lead<br />
        GET /deals/\{id}/convert/status/\{conversion_id}<br />
        GET /deals/installments<br />
        POST /deals/\{id}/installments<br />
        PATCH /deals/\{id}/installments/\{installment_id}<br />
        DELETE /deals\{id}/installments\{installment_id}<br />
      </td>
    </tr>

    <tr>
      <td>
        mail:read
      </td>

      <td>
        **Mail: Read only** Read mail threads and messages.
      </td>

      <td>
        GET /deals/\{id}/mailMessages<br />
        GET /mailbox/mailMessages/\{id}<br />
        GET /mailbox/mailThreads<br />
        GET /mailbox/mailThreads/\{id}<br />
        GET /mailbox/mailThreads/\{id}/mailMessages<br />
        GET /persons/\{id}/mailMessages<br />
        GET /organizations/\{id}/mailMessages<br />
      </td>
    </tr>

    <tr>
      <td>
        mail:full
      </td>

      <td>
        **Mail: Full access** Read, update and delete mail threads. Also grants read access to mail messages.
      </td>

      <td>
        PUT /mailbox/mailThreads/\{id}<br />
        DELETE /mailbox/mailThreads/\{id}<br />
        GET /deals/\{id}/mailMessages<br />
        GET /mailbox/mailMessages/\{id}<br />
        GET /mailbox/mailConnections<br />
        GET /mailbox/mailThreads<br />
        GET /mailbox/mailThreads/\{id}<br />
        GET /mailbox/mailThreads/\{id}/mailMessages<br />
        GET /persons/\{id}/mailMessages<br />
        GET /organizations/\{id}/mailMessages<br />
      </td>
    </tr>

    <tr>
      <td>
        activities:read
      </td>

      <td>
        **Activities: Read only** Read activities, its fields and types; all files and filters.
      </td>

      <td>
        GET /activities<br />
        GET /activities/collection<br />
        GET /activities/\{id}<br />
        GET /activityFields<br />
        GET /activityFields/\{fieldCode}<br />
        GET /activityTypes<br />
        GET /deals/\{id}/activities<br />
        GET /persons/\{id}/activities<br />
        GET /files<br />
        GET /files/\{id}<br />
        GET /files/\{id}/download<br />
        GET /filters<br />
        GET /filters/\{id}<br />
        GET /filters/helpers<br />
        GET /organizations/\{id}/activities<br />
        GET /users/\{id}/activities<br />
      </td>
    </tr>

    <tr>
      <td>
        activities:full
      </td>

      <td>
        **Activities: Full access** Create, read, update and delete activities and all files and filters. Also includes read access to activity fields and types.
      </td>

      <td>
        POST /activities<br />
        PUT /activities/\{id}<br />
        PATCH /activities/\{id}<br />
        DELETE /activities/\{id}<br />
        POST /files/remote<br />
        POST /files/remoteLink<br />
        POST /files<br />
        PUT /files/\{id}<br />
        DELETE /files/\{id}<br />
        POST /filters<br />
        PUT /filters/\{id}<br />
        DELETE /filters<br />
        DELETE /filters/\{id}<br />
        GET /activities<br />
        GET /activities/collection<br />
        GET /activities/\{id}<br />
        GET /activityFields<br />
        GET /activityFields\{fieldCode}<br />
        GET /activityTypes<br />
        GET /deals/\{id}/activities<br />
        GET /persons/\{id}/activities<br />
        GET /files<br />
        GET /files/\{id}<br />
        GET /files/\{id}/download<br />
        GET /filters<br />
        GET /filters/\{id}<br />
        GET /filters/helpers<br />
        GET /organizations/\{id}/activities<br />
        GET /users/\{id}/activities<br />
      </td>
    </tr>

    <tr>
      <td>
        contacts:read
      </td>

      <td>
        **Contacts: Read only** Read the data about persons and organizations, their related fields and followers; also all notes, files, filters.
      </td>

      <td>
        GET /deals/\{id}/persons<br />
        GET /persons/search<br />
        GET /persons/\{id}<br />
        GET /persons/\{id}/files<br />
        GET /persons/\{id}/products<br />
        GET /persons<br />
        GET /persons/collection<br />
        GET /personFields<br />
        GET /personFields/\{id} (API v1)<br />
        GET /personFields/\{fieldCode} (API v2)<br />
        GET /persons/\{id}/followers<br />
        GET /persons/\{id}/followers/changelog<br />
        GET /persons/\{id}/permittedUsers<br />
        GET /organizationFields<br />
        GET /organizationFields/\{id} (API v1)<br />
        GET /organizationFields/\{fieldCode} (API v2)<br />
        GET /organizations/\{id}/files<br />
        GET /organizations/\{id}/persons<br />
        GET /organizations/search<br />
        GET /organizations/\{id}<br />
        GET /organizations<br />
        GET /organizations/collection<br />
        GET /organizationRelationships<br />
        GET /organizationRelationships/\{id}<br />
        GET /organizations/\{id}/followers<br />
        GET /organizations/\{id}/followers/changelog<br />
        GET /organizations/\{id}/permittedUsers<br />
        GET /notes<br />
        GET /notes/\{id}<br />
        GET /notes/\{id}/comments<br />
        GET /notes/\{id}/comments/\{commentId}<br />
        GET /noteFields<br />
        GET /files<br />
        GET /files/\{id}<br />
        GET /files/\{id}/download<br />
        GET /filters<br />
        GET /filters/\{id}<br />
        GET /filters/helpers<br />
      </td>
    </tr>

    <tr>
      <td>
        contacts:full
      </td>

      <td>
        **Contacts: Full access** Create, read, update and delete persons and organizations and their followers; all notes, files, filters. Also grants read access to contacts-related fields.
      </td>

      <td>
        POST /persons<br />
        POST /persons/\{id}/picture<br />
        PUT /persons/\{id}<br />
        PATCH /persons/\{id}<br />
        PUT /persons/\{id}/merge<br />
        DELETE /persons/\{id}<br />
        DELETE /persons/\{id}/picture<br />
        POST /persons/\{id}/followers<br />
        DELETE /persons/\{id}/followers/\{follower_id}<br />
        POST /files/remote<br />
        POST /files/remoteLink<br />
        POST /organizations<br />
        PUT /organizations/\{id}<br />
        PATCH /organizations/\{id}<br />
        PUT /organizations/\{id}/merge<br />
        DELETE /organizations/\{id}<br />
        POST /organizationRelationships<br />
        PUT /organizationRelationships/\{id}<br />
        DELETE /organizationRelationships/\{id}<br />
        POST /organizations/\{id}/followers<br />
        DELETE /organizations/\{id}/followers/\{follower_id}<br />
        POST /notes<br />
        PUT /notes/\{id}<br />
        DELETE /notes/\{id}<br />
        POST /files<br />
        PUT /files/\{id}<br />
        DELETE /files/\{id}<br />
        POST /filters<br />
        PUT /filters/\{id}<br />
        DELETE /filters<br />
        DELETE /filters/\{id}<br />
        GET /deals/\{id}/persons<br />
        GET /persons/search<br />
        GET /persons/\{id}<br />
        GET /persons/\{id}/files<br />
        GET /persons/\{id}/products<br />
        GET /persons<br />
        GET /persons/collection<br />
        GET /personFields<br />
        GET /personFields/\{id} (API v1)<br />
        GET /personFields/\{fieldCode} (API v2)<br />
        GET /persons/\{id}/followers<br />
        GET /persons/\{id}/followers/changelog<br />
        GET /persons/\{id}/permittedUsers<br />
        GET /organizationFields<br />
        GET /organizationFields/\{id} (API v1)<br />
        GET /organizationFields/\{fieldCode} (API v2)<br />
        GET /organizations/\{id}/files<br />
        GET /organizations/\{id}/persons<br />
        GET /organizations/search<br />
        GET /organizations/\{id}<br />
        GET /organizations<br />
        GET /organizations/collection<br />
        GET /organizationRelationships<br />
        GET /organizationRelationships/\{id}<br />
        GET /organizations/\{id}/followers<br />
        GET /organizations/\{id}/followers/changelog<br />
        GET /organizations/\{id}/permittedUsers<br />
        GET /notes<br />
        GET /notes/\{id}<br />
        GET /notes/\{id}/comments<br />
        GET /notes/\{id}/comments/\{commentId}<br />
        GET /noteFields<br />
        GET /files<br />
        GET /files/\{id}<br />
        GET /files/\{id}/download<br />
        GET /filters<br />
        GET /filters/\{id}<br />
        GET /filters/helpers<br />
      </td>
    </tr>

    <tr>
      <td>
        products:read
      </td>

      <td>
        **Products: Read only** Read products, its fields, files, followers and products connected to a deal.
      </td>

      <td>
        GET /deals/\{id}/products<br />
        GET /products<br />
        GET /products/search<br />
        GET /products/\{id}<br />
        GET /products/\{id}/files<br />
        GET /products/\{id}/images<br />
        GET /productFields<br />
        GET /productFields/\{id} (API v1)<br />
        GET /productFields/\{fieldCode} (API v2)<br />
        GET /products/\{id}/followers<br />
        GET /products/\{id}/followers/changelog<br />
        GET /products/\{id}/permittedUsers<br />
        GET /products/\{id}/variations<br />
      </td>
    </tr>

    <tr>
      <td>
        products:full
      </td>

      <td>
        **Products: Full access** Create, read, update and delete products and its fields; add products to deals.
      </td>

      <td>
        POST /products<br />
        PUT /products/\{id}<br />
        PATCH /products/\{id}<br />
        PUT /products/\{id}/images<br />
        POST /productFields<br />
        PUT /productFields/\{id}<br />
        PATCH /products/\{id}/variations/\{id}<br />
        POST /products/\{id}/followers<br />
        POST /products/\{id}/images<br />
        POST /products/\{id}/variations<br />
        POST /deals/\{id}/products<br />
        POST /deals/\{id}/products/bulk<br />
        PATCH /deals/\{id}/products/\{product_attachment_id}<br />
        GET /deals/\{id}/products<br />
        GET /products<br />
        GET /products/search<br />
        GET /products/\{id}<br />
        GET /products/\{id}/files<br />
        GET /products/\{id}/images<br />
        GET /productFields<br />
        GET /productFields/\{id} (API v1)<br />
        GET /productFields/\{fieldCode} (API v2)<br />
        GET /products/\{id}/followers<br />
        GET /products/\{id}/followers/changelog<br />
        GET /products/\{id}/permittedUsers<br />
        GET /products/\{id}/variations<br />
        DELETE /products/\{id}<br />
        DELETE /products/\{id}/images<br />
        DELETE /productFields<br />
        DELETE /productFields/\{id} (API v1)<br />
        DELETE /productFields/\{fieldCode} (API v2)<br />
        PATCH /productFields/\{fieldCode}<br />
        POST /productFields/\{fieldCode}/options<br />
        PATCH /productFields/\{fieldCode}/options<br />
        DELETE /productFields/\{fieldCode}/options<br />
        DELETE /deals/\{id}/products/\{product_attachment_id}<br />
        DELETE /deals/\{id}/products<br />
        DELETE /products/\{id}/followers/\{follower_id}<br />
        DELETE /products/\{id}/variations/\{id}<br />
      </td>
    </tr>

    <tr>
      <td>
        deal-fields:full
      </td>

      <td>
        **Deal fields: Full access** Create, read, update and delete deal fields.
      </td>

      <td>
        GET /dealFields<br />
        GET /dealFields/\{id} (API v1)<br />
        GET /dealFields/\{fieldCode} (API v2)<br />
        POST /dealFields<br />
        PUT /dealFields/\{id}<br />
        PATCH /dealFields/\{fieldCode}<br />
        DELETE /dealFields<br />
        DELETE /dealFields/\{id} (API v1)<br />
        DELETE /dealFields/\{fieldCode} (API v2)<br />
        POST /dealFields/\{fieldCode}/options<br />
        PATCH /dealFields/\{fieldCode}/options<br />
        DELETE /dealFields/\{fieldCode}/options<br />
      </td>
    </tr>

    <tr>
      <td>
        project-fields:full
      </td>

      <td>
        **Project fields: Full access** Create, read, update and delete project fields.
      </td>

      <td>
        GET /projectFields<br />
        GET /projectFields/\{fieldCode} (API v2)<br />
        POST /projectFields<br />
        PATCH /projectFields/\{fieldCode}<br />
        DELETE /projectFields/\{fieldCode}<br />
        POST /projectFields/\{fieldCode}/options<br />
        PATCH /projectFields/\{fieldCode}/options<br />
        DELETE /projectFields/\{fieldCode}/options<br />
      </td>
    </tr>

    <tr>
      <td>
        product-fields:full
      </td>

      <td>
        **Product fields: Full access** Create, read, update and delete product fields
      </td>

      <td>
        GET /productFields<br />
        GET /productFields/\{id} (API v1)<br />
        GET /productFields/\{fieldCode} (API v2)<br />
        POST /productFields<br />
        PUT /productFields/\{id}<br />
        PATCH /productFields/\{fieldCode}<br />
        DELETE /productFields<br />
        DELETE /productFields/\{id} (API v1)<br />
        DELETE /productFields/\{fieldCode} (API v2)<br />
        POST /productFields/\{fieldCode}/options<br />
        PATCH /productFields/\{fieldCode}/options<br />
        DELETE /productFields/\{fieldCode}/options<br />
      </td>
    </tr>

    <tr>
      <td>
        contact-fields:full
      </td>

      <td>
        **Contact fields: Full access** Create, read, update and delete person and organization fields.
      </td>

      <td>
        GET /personFields<br />
        GET /personFields/\{id} (API v1)<br />
        GET /personFields/\{fieldCode} (API v2)<br />
        POST /personFields<br />
        PUT /personFields/\{id}<br />
        PATCH /personFields/\{fieldCode}<br />
        DELETE /personFields<br />
        DELETE /personFields/\{id} (API v1)<br />
        DELETE /personFields/\{fieldCode} (API v2)<br />
        POST /personFields/\{fieldCode}/options<br />
        PATCH /personFields/\{fieldCode}/options<br />
        DELETE /personFields/\{fieldCode}/options<br />
        GET /organizationFields<br />
        GET /organizationFields/\{id} (API v1)<br />
        GET /organizationFields/\{fieldCode} (API v2)<br />
        POST /organizationFields<br />
        PUT /organizationFields/\{id}<br />
        PATCH /organizationFields/\{fieldCode}<br />
        DELETE /organizationFields<br />
        DELETE /organizationFields/\{id} (API v1)<br />
        DELETE /organizationFields/\{fieldCode} (API v2)<br />
        POST /organizationFields/\{fieldCode}/options<br />
        PATCH /organizationFields/\{fieldCode}/options<br />
        DELETE /organizationFields/\{fieldCode}/options<br />
      </td>
    </tr>

    <tr>
      <td>
        users:read
      </td>

      <td>
        **Read users data** Read data about users (people with access to a Pipedrive account), their permissions, roles and followers.
      </td>

      <td>
        GET /users<br />
        GET /users/\{id}<br />
        GET /users/find<br />
        GET /users/\{id}/followers<br />
        GET /users/\{id}/roleSettings<br />
        GET /users/\{id}/permissions<br />
        GET /legacyTeams<br />
        GET /legacyTeams/\{id}<br />
        GET /legacyTeams/\{id}/users<br />
        GET /legacyTeams/users/\{id}<br />
        GET /users/\{id}/roleAssignments<br />
        GET /billing/subscriptions/addons<br />
      </td>
    </tr>

    <tr>
      <td>
        recents:read
      </td>

      <td>
        **See recent account activity** Read all recent changes occurred in an account. Includes data about activities, activity types, deals, files, filters, notes, persons, organizations, pipelines, stages, products and users.
      </td>

      <td>
        GET /recents<br />
        GET /deals/\{id}/flow<br />
        GET /persons/\{id}/flow<br />
        GET /organizations/\{id}/flow<br />
        GET /deals/\{id}/changelog<br />
        GET /persons/\{id}/changelog<br />
        GET /organizations/\{id}/changelog<br />
      </td>
    </tr>

    <tr>
      <td>
        search:read
      </td>

      <td>
        **Search for all data** Search across the account for deals, persons, organizations, files and products, and see details about the returned results.
      </td>

      <td>
        GET /recents<br />
        GET /deals/search<br />
        GET /leads/search<br />
        GET /products/search<br />
        GET /persons/search<br />
        GET /organizations/search<br />
        GET /projects/search<br />
        GET /itemSearch<br />
        GET /itemSearch/field<br />
      </td>
    </tr>

    <tr>
      <td>
        admin
      </td>

      <td>
        **Administer account** Allows to do many things that an administrator can do in a Pipedrive company account - create, read, update and delete pipelines and its stages; deal, person and organization fields; activity types; users and permissions, etc. It also allows the app to create webhooks and fetch and delete webhooks that are created by the app.

        **Before requesting this scope, see [below](https://pipedrive.readme.io/docs/marketplace-scopes-and-permissions-explanations#permission-set-effect-on-admin-scope) how it can effect non-admin users.**
      </td>

      <td>
        POST /stages<br />
        PUT /stages/\{id}<br />
        PATCH /stages/\{id}<br />
        DELETE /stages/\{id}<br />
        POST /pipelines<br />
        PUT /pipelines/\{id}<br />
        PATCH /pipelines/\{id}<br />
        DELETE /pipelines/\{id}<br />
        GET /webhooks<br />
        POST /webhooks<br />
        DELETE /webhooks/\{id}<br />
        POST /users<br />
        PUT /users/\{id}<br />
        POST /dealFields<br />
        PUT /dealFields/\{id}<br />
        DELETE /dealFields<br />
        DELETE /dealFields/\{id} (API v1)<br />
        DELETE /dealFields/\{fieldCode} (API v2)<br />
        PATCH /dealFields/\{fieldCode}<br />
        POST /dealFields/\{fieldCode}/options<br />
        PATCH /dealFields/\{fieldCode}/options<br />
        DELETE /dealFields/\{fieldCode}/options<br />
        POST /activityTypes<br />
        PUT /activityTypes/\{id}<br />
        DELETE /activityTypes/\{id}<br />
        POST /personFields<br />
        PUT /personFields/\{id}<br />
        DELETE /personFields<br />
        DELETE /personFields/\{id} (API v1)<br />
        DELETE /personFields/\{fieldCode} (API v2)<br />
        PATCH /personFields/\{fieldCode}<br />
        POST /personFields/\{fieldCode}/options<br />
        PATCH /personFields/\{fieldCode}/options<br />
        DELETE /personFields/\{fieldCode}/options<br />
        POST /organizationFields<br />
        PUT /organizationFields/\{id}<br />
        DELETE /organizationFields<br />
        DELETE /organizationFields/\{id} (API v1)<br />
        DELETE /organizationFields/\{fieldCode} (API v2)<br />
        PATCH /organizationFields/\{fieldCode}<br />
        POST /organizationFields/\{fieldCode}/options<br />
        PATCH /organizationFields/\{fieldCode}/options<br />
        DELETE /organizationFields/\{fieldCode}/options<br />
        GET /stages<br />
        GET /stages/\{id}<br />
        GET /pipelines<br />
        GET /pipelines/\{id}<br />
        GET /dealFields<br />
        GET /dealFields/\{id} (API v1)<br />
        GET /dealFields/\{fieldCode} (API v2)<br />
        GET /activityTypes<br />
        GET /personFields<br />
        GET /personFields/\{id} (API v1)<br />
        GET /personFields/\{fieldCode} (API v2)<br />
        GET /organizationFields<br />
        GET /organizationFields/\{id} (API v1)<br />
        GET /organizationFields/\{fieldCode} (API v2)<br />
        POST /legacyTeams<br />
        PUT /legacyTeams/\{id}<br />
        POST /legacyTeams/\{id}/users<br />
        DELETE /legacyTeams/\{id}/users<br />
        GET /permissionSets<br />
        GET /permissionSets/\{id}<br />
        GET /permissionSets/\{id}/assignments<br />
        GET /roles<br />
        GET /roles/\{id}<br />
        GET /roles/\{id}/assignments<br />
        GET /roles/\{id}/settings<br />
        GET /roles/\{id}/pipelines<br />
        POST /roles<br />
        POST /roles/\{id}/assignments<br />
        POST /roles/\{id}/settings<br />
        PUT /roles/\{id}<br />
        PUT /roles/\{id}/pipelines<br />
        DELETE /roles/\{id}<br />
        DELETE /roles/\{id}/assignments<br />
      </td>
    </tr>

    <tr>
      <td>
        leads:read
      </td>

      <td>
        **Leads: Read only** Read data about leads and lead labels.
      </td>

      <td>
        GET /leads<br />
        GET /leads/archived<br />
        GET /leads/\{id}<br />
        GET /leads/\{id}/permittedUsers<br />
        GET /leadSources<br />
        GET /leadLabels<br />
        GET /leads/search<br />
        GET /leads/\{id}/convert/status/\{conversion_id}<br />
      </td>
    </tr>

    <tr>
      <td>
        leads:full
      </td>

      <td>
        **Leads: Full access** Create, read, update and delete leads and lead labels.
      </td>

      <td>
        POST /leads<br />
        GET /leads<br />
        GET /leads/archived<br />
        GET /leads/search<br />
        GET /leads/\{id}<br />
        GET /leads/\{id}/permittedUsers<br />
        PATCH /leads/\{id}<br />
        DELETE /leads/\{id}<br />
        GET /leadSources<br />
        POST /leadLabels<br />
        GET /leadLabels<br />
        PATCH /leadLabels/\{id}<br />
        DELETE /leadLabels/\{id}<br />
        POST /leads/\{id}/convert/deal<br />
        GET /leads/\{id}/convert/status/\{conversion_id}<br />
      </td>
    </tr>

    <tr>
      <td>
        phone-integration
      </td>

      <td>
        **Call logs** Enables advanced call integration features like logging call duration and other metadata, and play call recordings inside Pipedrive.
      </td>

      <td>
        POST /callLogs<br />
        DELETE /callLogs/\{id}<br />
        POST /callLogs/\{id}/recordings<br />
        GET /callLogs<br />
        GET /callLogs/\{id}<br />
      </td>
    </tr>

    <tr>
      <td>
        goals:read
      </td>

      <td>
        **Goals: Read only** Read data on all goals.
      </td>

      <td>
        GET /goals/count/by-\{goalAssignee}<br />
        GET /goals/find<br />
        GET /goals/find-intervals/custom<br />
        GET /goals/find-intervals/\{period}<br />
        GET /goals/\{id}/results<br />
      </td>
    </tr>

    <tr>
      <td>
        goals:full
      </td>

      <td>
        **Goals: Full access** Create, read, update and delete goals.
      </td>

      <td>
        GET /goals/count/by-\{goalAssignee}<br />
        GET /goals/find<br />
        GET /goals/find-intervals/custom<br />
        GET /goals/find-intervals/\{period}<br />
        GET /goals/\{id}/results<br />
        POST /goals<br />
        PUT /goals/\{id}<br />
        DELETE /goals/\{id}<br />
      </td>
    </tr>

    <tr>
      <td>
        video-calls
      </td>

      <td>
        **Video calls integration** Allows application to register as a video call integration provider and create conference links
      </td>

      <td>
        POST /meetings/user-provider-links<br />
        DELETE /meetings/user-provider-links/\{id}<br />
      </td>
    </tr>

    <tr>
      <td>
        messengers-integration
      </td>

      <td>
        **Messaging integration** Allows application to register as a messengers integration provider and allows them to deliver incoming messages and their statuses
      </td>

      <td>
        POST /channels<br />
        POST /channels/messages/receive<br />
        DELETE /channels/\{id}<br />
        DELETE /channels/\{channel-id}/conversations/\{conversation-id}<br />
      </td>
    </tr>

    <tr>
      <td>
        projects:read
      </td>

      <td>
        **Projects: Read only** Read data about projects and its related data, project templates and tasks.
      </td>

      <td>
        GET /projects<br />
        GET /projects/\{id}<br />
        GET /projects/boards<br />
        GET /projects/boards/\{id}<br />
        GET /projects/phases<br />
        GET /projects/phases/\{id}<br />
        GET /projects/\{id}/plan<br />
        GET /projects/\{id}/activities<br />
        GET /projects/\{id}/tasks<br />
        GET /projects/\{id}/groups<br />
        GET /boards<br />
        GET /boards/\{id}<br />
        GET /phases<br />
        GET /phases/\{id}<br />
        GET /tasks<br />
        GET /tasks/\{id}<br />
        GET /projectTemplates<br />
        GET /projectTemplates/\{id}<br />
        GET /projects/search<br />
        GET /projects/\{id}/changelog<br />
        GET /projects/\{id}/permittedUsers<br />
        GET /projectFields<br />
        GET /projectFields/\{fieldCode} (API v2)<br />
      </td>
    </tr>

    <tr>
      <td>
        projects:full
      </td>

      <td>
        **Projects: Full access** Create, read, update and delete projects and tasks. Gives access to read project-related data, including boards, phases, groups and project templates, as well as access to read and update project plan items.
      </td>

      <td>
        GET /projects<br />
        GET /projects/\{id}<br />
        GET /projects/boards<br />
        GET /projects/boards/\{id}<br />
        GET /projects/phases<br />
        GET /projects/phases/\{id}<br />
        GET /projects/\{id}/plan<br />
        GET /projects/\{id}/activities<br />
        GET /projects/\{id}/tasks<br />
        GET /projects/\{id}/groups<br />
        GET /boards<br />
        GET /boards/\{id}<br />
        GET /phases<br />
        GET /phases/\{id}<br />
        GET /tasks<br />
        GET /tasks/\{id}<br />
        GET /projectTemplates<br />
        GET /projectTemplates/\{id}<br />
        GET /projects/search<br />
        GET /projects/\{id}/changelog<br />
        GET /projects/\{id}/permittedUsers<br />
        GET /projectFields<br />
        GET /projectFields/\{fieldCode} (API v2)<br />
        POST /projects<br />
        PUT /projects/\{id}<br />
        PATCH /projects/\{id}<br />
        DELETE /projects/\{id}<br />
        POST /boards<br />
        PATCH /boards/\{id}<br />
        DELETE /boards/\{id}<br />
        POST /phases<br />
        PATCH /phases/\{id}<br />
        DELETE /phases/\{id}<br />
        POST /projects/\{id}/archive<br />
        PUT /projects/\{id}/plan/activities/\{id}<br />
        PUT /projects/\{id}/plan/tasks/\{id}<br />
        POST /tasks<br />
        PUT /tasks/\{id}<br />
        PATCH /tasks/\{id}<br />
        DELETE /tasks/\{id}<br />
      </td>
    </tr>

    <tr>
      <td>
        webhooks:read
      </td>

      <td>
        **Webhooks: Read only** Read data about webhooks created by the app.
      </td>

      <td>
        GET /webhooks<br />
      </td>
    </tr>

    <tr>
      <td>
        webhooks:full
      </td>

      <td>
        **Webhooks: Full access** Create, read and delete webhooks.
      </td>

      <td>
        GET /webhooks<br />
        POST /webhooks<br />
        DELETE /webhooks/\{id}<br />
      </td>
    </tr>
  </tbody>
</Table>

<hr />

## Permission set effect on admin scope

<hr />

The admin scope requires the user who is installing an app (from the Pipedrive's Marketplace), to have admin rights within the company. As the Marketplace doesn't restrict non-admin users from installing apps, your app will need to be able to handle users without admin rights installing the app, when the admin scope is required.

When your app requests admin scope access, the app will need to check if it can complete all of the required functionalities/actions through a non-admin user or whether those actions would require the permissions of an Admin. If the request fails, check to see if the user is a non-admin user and/or falls under a certain permission set or a visibility group. You can check that through the [`GET /users/{id}/permissions`](https://developers.pipedrive.com/docs/api/v1/Users#getUserPermissions) endpoint. For additional information about user restrictions, you can see the list role settings - [`GET /users/{id}/roleSettings`](https://developers.pipedrive.com/docs/api/v1/Users#getUserRoleSettings) and the list user role assignments - [`GET /users/{id}/roleAssignments`](https://developers.pipedrive.com/docs/api/v1/Users#getUserRoleAssignments).

If an admin has installed the app before any regular user, your app may work correctly for non-admin users. Example use-case:

*Your app needs to create activities with a custom activity type. An admin user of a company has installed the app and the custom activity type has been created for their company. Now, when a regular user who's a part of the same company installs the app, your app will be able to create the activities with before created activity type.*

Affected use-cases can include your **app creating, editing or deleting activity types, stages and pipelines as well as custom fields**.