# Gift-a-way REST API Documentation

**Base URL**: `/api/v1`

All responses follow a consistent JSON envelope:

Success:
```json
{
  "success": true,
  "message": "Success description",
  "data": { ... },
  "meta": { "count": 10, "nextCursor": "..." }
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": []
  }
}
```

Protected endpoints require header:
`Authorization: Bearer <CognitoAccessToken>`

---

## Health Check
- `GET /health` & `GET /api/v1/health` — Returns service health and active execution modes (`local` vs `aws`).

## Authentication (`/api/v1/auth`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register user in Cognito & create profile (`{ name, email, password, city }`) |
| POST | `/auth/verify-email` | Public | Confirm email verification code (`{ email, code }`) |
| POST | `/auth/resend-verification` | Public | Resend Cognito confirmation code (`{ email }`) |
| POST | `/auth/login` | Public | Authenticate via Cognito & return tokens (`{ email, password }`) |
| POST | `/auth/refresh` | Public | Refresh access/ID token (`{ refreshToken, email? }`) |
| POST | `/auth/logout` | Bearer | Invalidate Cognito session (`{ refreshToken? }`) |

## Users (`/api/v1/users`)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/users/me` | Bearer | Get authenticated user's profile |
| PATCH | `/users/me` | Bearer | Update own `name` or `city` |

## Events (`/api/v1/events`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/events` | Bearer | Create event & add creator as ORGANIZER (`{ eventName, description, budgetMin, budgetMax, exchangeDate, joinDeadline, allowReassignmentAfterDraw }`) |
| GET | `/events` | Bearer | List events the authenticated user participates in (paginated) |
| POST | `/events/join` | Bearer | Join an event using `{ inviteCode }` |
| GET | `/events/:eventId` | Participant | Get event details |
| PATCH | `/events/:eventId` | Organizer | Update event settings, `allowReassignmentAfterDraw`, or `drawFrozen` |
| DELETE | `/events/:eventId` | Organizer | Cancel event & notify active participants |
| POST | `/events/:eventId/join` | Bearer | Join specific event (`{ inviteCode? }`) |
| POST | `/events/:eventId/close-registration` | Organizer | Transition `OPEN -> REGISTRATION_CLOSED` |
| POST | `/events/:eventId/complete` | Organizer | Transition `DRAW_COMPLETED -> COMPLETED` |
| POST | `/events/:eventId/invite` | Organizer | Send SES invitation emails (`{ emails: [...] }`) |
| POST | `/events/:eventId/remind` | Organizer | Send SES reminder emails to active participants |
| GET | `/events/:eventId/dashboard` | Organizer | Summary metrics, notification stats, draw version & recent audit logs |
| GET | `/events/:eventId/audit-logs` | Organizer | Paginated event audit trail |

## Participants (`/api/v1/events/:eventId`)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/events/:eventId/participants` | Participant | List event participants (supports `?status=ACTIVE&limit=50&cursor=...`) |
| GET | `/events/:eventId/participants/me` | Participant | Get own participant record |
| PATCH | `/events/:eventId/participants/me` | Participant | Update own `name` or `city` |
| POST | `/events/:eventId/leave` | Participant | Leave event (marks `LEFT` before draw; triggers dynamic reassignment after draw) |
| POST | `/events/:eventId/participants/:userId/inactive` | Organizer | Mark participant inactive (triggers reassignment if after draw) |

## Wishlists (`/api/v1/events/:eventId`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/events/:eventId/wishlist/items` | Participant | Add item (`{ title, description, productUrl, priority: LOW|MEDIUM|HIGH }`) |
| GET | `/events/:eventId/wishlist/me` | Participant | Get own wishlist |
| PATCH | `/events/:eventId/wishlist/items/:itemId` | Participant | Update own wishlist item |
| DELETE | `/events/:eventId/wishlist/items/:itemId` | Participant | Delete own wishlist item |
| GET | `/events/:eventId/recipient/wishlist` | Participant | View ONLY your assigned Secret Santa recipient's wishlist |

## Restrictions (`/api/v1/events/:eventId`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/events/:eventId/restrictions` | Participant | Add directed restriction (`{ cannotDrawUserId }`) |
| GET | `/events/:eventId/restrictions/me` | Participant | List your own restrictions |
| DELETE | `/events/:eventId/restrictions/:restrictionId` | Participant | Remove your own restriction |

## Assignments & Draw (`/api/v1/events/:eventId`)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/events/:eventId/draw` | Organizer | Generate constraint-based draw atomically & dispatch private emails |
| GET | `/events/:eventId/draw-status` | Participant | Check draw completion & freeze status |
| GET | `/events/:eventId/my-assignment` | Participant | Retrieve ONLY your own assigned recipient (`{ eventId, drawVersion, recipient: { userId, name, city } }`) |
| POST | `/events/:eventId/reassign` | Organizer | Reassign draw (`{ dropoutUserId?, forceReassign? }`) |
