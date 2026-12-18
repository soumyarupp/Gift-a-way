# Gift-a-way Backend Architecture

## 1. High-Level System Architecture

Gift-a-way uses a layered, serverless-compatible Express.js architecture that runs identically during local Node.js development and when deployed behind Amazon API Gateway and AWS Lambda.

```text
React Frontend (AWS Amplify - external)
        |
        v
Amazon API Gateway (REST Proxy /{proxy+})
        |
        v
AWS Lambda (src/lambda.js via serverless-http)
        |
        v
Express.js App (src/app.js)
  |-- Security & Validation Middleware (Helmet, CORS, Rate Limit, Zod, Cognito JWT)
  v
Routes (src/routes/*)
  v
Controllers (src/controllers/*)
  v
Services (src/services/*)  <--->  Algorithms (src/algorithms/*)
  |                                   |
  |                                   +--> Amazon SES (notification.service.js)
  v
Repositories (src/repositories/*)
  v
Amazon DynamoDB (GiftAWayMain + GiftAWayAssignments)
```

## 2. Dual Execution Mode (Zero Business Logic Duplication)

- **Local Development Mode** (`src/server.js`): Starts a standard HTTP Express server. When `STORAGE_MODE=local`, `AUTH_MODE=local`, and `EMAIL_MODE=local` are set, local adapters emulate DynamoDB (including conditional expressions and `TransactWriteItems`), Cognito JWTs, and SES email outbox so the entire API and automated tests run offline without AWS credentials.
- **AWS Production Mode** (`src/lambda.js`): Wraps the exact same `src/app.js` instance using `serverless-http`. Setting `STORAGE_MODE=aws`, `AUTH_MODE=aws`, and `EMAIL_MODE=aws` routes every database, authentication, and email call through AWS SDK v3 (`DynamoDBDocumentClient`, `CognitoIdentityProviderClient` + `aws-jwt-verify`, and `SESClient`).

## 3. Security & Privacy Architecture

1. **Identity Isolation**: Every protected route extracts `req.user.userId` exclusively from the verified Cognito JWT `sub` claim (`src/middleware/auth.middleware.js`). Any `userId` sent in query strings or request bodies is never trusted for authorization.
2. **Assignment Isolation**: Assignments are stored in a dedicated `GiftAWayAssignments` table and queried strictly by `GetItem(PK=EVENT#<eventId>#V#<version>, SK=GIVER#<req.user.userId>)`. No public or organizer endpoint ever returns the complete assignment mapping.
3. **Log Redaction**: `src/utils/logger.js` outputs structured JSON for Amazon CloudWatch Logs and automatically redacts `password`, tokens, `assignments`, `fullMapping`, and `recipientId`.
4. **Least-Privilege IAM**: The SAM template (`infrastructure/template.yaml`) scopes Lambda IAM permissions exclusively to the two Gift-a-way DynamoDB tables, the Cognito User Pool, and SES `SendEmail`.
