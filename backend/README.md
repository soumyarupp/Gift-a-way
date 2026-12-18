# Gift-a-way Backend

**Making Secret Santa Simple, Smart and Private.**

Gift-a-way is a production-structured, serverless-ready Node.js & AWS backend for organizing Secret Santa gift exchanges across friends, families, college groups, and distributed teams.

---

## Main Features
- **Amazon Cognito Authentication**: Registration, email verification, login, JWT verification, refresh tokens, and logout/revocation.
- **Event & Invite Management**: Create events, budget ranges, deadlines, unique invite codes, registration closure, organizer dashboard, and audit logs.
- **Constraint-Based Matching Engine**: Randomized bipartite augmenting-path matching (`O(VE)`) with Fisher-Yates shuffling and strict validation (no self-assignments, no duplicates, directed restrictions respected, impossible scenarios detected).
- **Dynamic Dropout Reassignment**: Atomic reassignment with versioned draws when a participant drops out after the draw, plus organizer freeze controls.
- **Privacy-Preserving Architecture**: Isolated `GiftAWayAssignments` DynamoDB table; participants and organizers can never retrieve full assignment mappings from any endpoint.
- **Private Wishlists**: Create/update/delete gift wishes; only a participant's assigned Secret Santa can view their wishlist.
- **Amazon SES Notifications**: Isolated, status-tracked email notifications with retry support so email failures never roll back a completed draw.

---

## Technology Stack
- **Runtime & Framework**: Node.js 20+, Express.js, JavaScript ES6+
- **AWS Services**: AWS Lambda (`serverless-http`), Amazon API Gateway, Amazon DynamoDB (AWS SDK v3), Amazon Cognito (`aws-jwt-verify`), Amazon SES, Amazon CloudWatch, AWS IAM, AWS SAM
- **Validation & Security**: Zod, Helmet, CORS, `express-rate-limit`
- **Testing**: Jest & Supertest

---

## Project Folder Structure
```text
gift-a-way-backend/
├── src/
│   ├── config/          # env.js, aws.js, dynamodb.js, cognito.js, localStore.js
│   ├── routes/          # Express route definitions
│   ├── controllers/     # HTTP request/response handlers
│   ├── services/        # Business logic & SES notification service
│   ├── repositories/    # DynamoDB single/two-table data access & transactions
│   ├── algorithms/      # Bipartite matching, validation, dropout reassignment
│   ├── middleware/      # Cognito JWT auth, RBAC, Zod validation, error handling
│   ├── validators/      # Zod request schemas
│   ├── utils/           # AppError, asyncHandler, response helpers, CloudWatch logger
│   ├── app.js           # Shared Express application
│   ├── lambda.js        # AWS Lambda handler (serverless-http)
│   └── server.js        # Local Express server entrypoint
├── tests/
│   ├── unit/            # Matching & reassignment algorithm tests
│   ├── integration/     # Auth, event, participant, wishlist, draw & dropout API tests
│   └── security/        # Assignment privacy & RBAC authorization tests
├── docs/                # Architecture, DB design, algorithm, API, deployment & Postman
├── infrastructure/      # AWS SAM template (template.yaml)
├── scripts/             # Sample seed script (seed.js)
├── .env.example
└── package.json
```

---

## Prerequisites
- Node.js `>= 20`
- npm `>= 10`
- AWS CLI + AWS SAM CLI (only needed for AWS deployment)

## Installation
```bash
npm install
cp .env.example .env
```

## Environment Variables
See [`.env.example`](./.env.example). By default, `STORAGE_MODE=local`, `AUTH_MODE=local`, and `EMAIL_MODE=local` let you run and test everything offline with zero AWS credentials. Switch them to `aws` (automatically enabled inside AWS Lambda) for production AWS services.

## Local Development
```bash
# Start development server with auto-reload
npm run dev

# Or start standard server
npm start

# Run sample seed script
npm run seed
```
Verify health check: `GET http://localhost:3000/api/v1/health`

---

## API Overview (`/api/v1`)
Full request/response details are in [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) and the importable Postman collection [docs/Gift-a-way.postman_collection.json](./docs/Gift-a-way.postman_collection.json).

- **Auth & Users**: `/auth/register`, `/auth/verify-email`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/users/me`
- **Events**: `/events`, `/events/join`, `/events/:eventId`, `/events/:eventId/join`, `/events/:eventId/close-registration`, `/events/:eventId/complete`, `/events/:eventId/dashboard`, `/events/:eventId/audit-logs`
- **Participants**: `/events/:eventId/participants`, `/events/:eventId/participants/me`, `/events/:eventId/leave`
- **Wishlists**: `/events/:eventId/wishlist/items`, `/events/:eventId/wishlist/me`, `/events/:eventId/recipient/wishlist`
- **Restrictions**: `/events/:eventId/restrictions`, `/events/:eventId/restrictions/me`, `/events/:eventId/restrictions/:restrictionId`
- **Assignments**: `/events/:eventId/draw`, `/events/:eventId/draw-status`, `/events/:eventId/my-assignment`, `/events/:eventId/reassign`

---

## Architecture, Database & Algorithm Guides
- [Architecture Overview](./docs/ARCHITECTURE.md)
- [DynamoDB Database Design](./docs/DATABASE_DESIGN.md)
- [Matching & Reassignment Algorithm](./docs/MATCHING_ALGORITHM.md)
- [AWS SAM Deployment Guide](./docs/DEPLOYMENT.md)

---

## Testing
```bash
# Run all unit, integration, and security tests
npm test

# Run specific suites
npm run test:unit
npm run test:integration
npm run test:security

# Run linter
npm run lint
```

## Security Considerations
- **No plaintext passwords**: Managed by Amazon Cognito (salted `scrypt` + HMAC JWTs in local dev simulator).
- **Zero trust on client `userId`**: Identity is read solely from verified JWT `sub`.
- **Optimistic Concurrency & Atomic Transactions**: Event `version` conditional checks inside DynamoDB `TransactWriteItems` prevent duplicate draws and concurrent dropout race conditions.
- **Assignment Privacy**: Assignments live in an isolated table and are fetched only via `GetItem(GIVER#<authenticatedUserId>)`.
