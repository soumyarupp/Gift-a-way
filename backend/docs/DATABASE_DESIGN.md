# DynamoDB Database Design

## 1. Design Choice: Hybrid Two-Table Architecture

Gift-a-way uses a **Hybrid Two-Table Design**:
1. **`GiftAWayMain`** — Single-table design holding Users, Events, Participants, Wishlists, Restrictions, Notifications, and AuditLogs.
2. **`GiftAWayAssignments`** — Dedicated high-security table holding Secret Santa giver-to-recipient pairs.

### Trade-offs & Why Two Tables?
- **Pure Single-Table (1 table)** minimizes operational overhead and allows joining entities within one partition (`EVENT#<eventId>`), which is ideal for Events, Participants, Wishlists, Restrictions, AuditLogs, and Notifications.
- **Separating `GiftAWayAssignments`** provides **defense-in-depth**:
  - Allows independent IAM least-privilege policies, KMS encryption, and CloudWatch access alarms on secret pairings.
  - Prevents accidental `Query(PK = EVENT#<eventId>)` scans from ever touching assignment records alongside general event metadata.
  - Still supports atomic `TransactWriteItems` across both tables in DynamoDB!

## 2. Key Schema & Entities

### Table 1: `GiftAWayMain`
- Primary Key: `PK` (String), `SK` (String)
- `GSI1`: `GSI1PK` (String), `GSI1SK` (String)
- `GSI2`: `GSI2PK` (String), `GSI2SK` (String)

| Entity | PK | SK | GSI1PK / GSI1SK | GSI2PK / GSI2SK |
|---|---|---|---|---|
| **User** | `USER#<userId>` | `PROFILE` | `EMAIL#<email>` / `USER` | - |
| **Event** | `EVENT#<eventId>` | `METADATA` | `INVITE#<code>` / `EVENT` | `ORGANIZER#<orgId>` / `EVENT#<createdAt>#<eventId>` |
| **Participant** | `EVENT#<eventId>` | `PARTICIPANT#<userId>` | `USER#<userId>` / `EVENT#<eventId>` | - |
| **Wishlist** | `EVENT#<eventId>` | `WISHLIST#<userId>` | - | - |
| **Restriction** | `EVENT#<eventId>` | `RESTRICTION#<userId>#<cannotDrawId>` | `RESTRICTION#<restId>` / `EVENT#<eventId>` | - |
| **Notification** | `EVENT#<eventId>` | `NOTIFICATION#<ts>#<notifId>` | - | - |
| **AuditLog** | `EVENT#<eventId>` | `AUDIT#<ts>#<auditId>` | - | - |

### Table 2: `GiftAWayAssignments`
- Primary Key: `PK` (String), `SK` (String)
- `GSI1`: `GSI1PK` (String), `GSI1SK` (String)

| Entity | PK | SK | GSI1PK / GSI1SK |
|---|---|---|---|
| **Assignment** | `EVENT#<eventId>#V#<drawVersion>` | `GIVER#<giverUserId>` | `EVENT#<eventId>#V#<drawVersion>` / `RECIPIENT#<recipientUserId>` |

## 3. Access Patterns

1. **Get user profile**: `GetItem(PK=USER#<userId>, SK=PROFILE)`
2. **Lookup event by invite code**: `Query(GSI1: GSI1PK=INVITE#<code>, GSI1SK=EVENT)`
3. **List events a user joined**: `Query(GSI1: GSI1PK=USER#<userId>, begins_with(GSI1SK, EVENT#))`
4. **List participants in an event**: `Query(PK=EVENT#<eventId>, begins_with(SK, PARTICIPANT#))`
5. **Get own wishlist / recipient wishlist**: `GetItem(PK=EVENT#<eventId>, SK=WISHLIST#<userId>)`
6. **List my restrictions**: `Query(PK=EVENT#<eventId>, begins_with(SK, RESTRICTION#<userId>#))`
7. **Get my Secret Santa assignment (O(1), isolated)**: `GetItem(GiftAWayAssignments, PK=EVENT#<eventId>#V#<currentDrawVersion>, SK=GIVER#<myUserId>)`

## 4. Concurrency, Conditional Writes & Transactions

- **Duplicate registration prevention**: `PutItem` with `ConditionExpression: "attribute_not_exists(PK) AND attribute_not_exists(SK)"`.
- **Duplicate restriction prevention**: Deterministic `SK = RESTRICTION#<userId>#<cannotDrawUserId>` + `attribute_not_exists(SK)`.
- **Concurrent draw protection**: `EVENT#<eventId>/METADATA` carries an integer `version` attribute. `saveDrawAtomically` uses `TransactWriteItems` containing:
  1. `Update` on `EVENT#<eventId>/METADATA` with `ConditionExpression: "attribute_exists(PK) AND #version = :expectedVersion"` (incrementing `version` and `currentDrawVersion` and setting `status = DRAW_COMPLETED`).
  2. `Put` for every assignment record in `GiftAWayAssignments` with `attribute_not_exists(PK)`.
  3. `Put` for the `AUDIT_LOG` item.
  4. (During dropout) `Update` on `PARTICIPANT#<dropoutUserId>` with `ConditionExpression: "#status = :active"`.
- **Why transactions alone are not enough**: Transactions are atomic *once submitted*, but two concurrent requests could read stale state (`version = 1`) before either writes. Including `#version = :expectedVersion` (Optimistic Concurrency Control) inside the transaction guarantees only the first writer commits and any concurrent draw or concurrent dropout fails safely with `409 Conflict` rather than corrupting assignments.
- **Pagination**: List endpoints (`GET /events`, `GET /events/:eventId/participants`, `GET /events/:eventId/audit-logs`) use DynamoDB `Limit` and base64url-encoded `LastEvaluatedKey` cursors.
