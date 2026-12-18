# AWS Deployment Guide (AWS SAM)

## 1. Prerequisites
- AWS Account with permissions for CloudFormation, Lambda, API Gateway, DynamoDB, Cognito, SES, IAM, and CloudWatch.
- [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) configured (`aws configure`).
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).
- Node.js 20+ installed.

## 2. Verify SES Sender Identity
Before deploying to production, verify your sender email address or domain in **Amazon SES** (`ap-south-1` or your chosen region):
```bash
aws ses verify-email-identity --email-address noreply@yourdomain.com
```
*(If your AWS account is in the SES Sandbox, also verify recipient email addresses for testing or request production SES access.)*

## 3. Build and Deploy with AWS SAM
From the repository root:

```bash
# Install production dependencies cleanly if needed
npm ci --omit=dev

# Build the SAM package using infrastructure/template.yaml
sam build --template-file infrastructure/template.yaml

# Deploy interactively (first time)
sam deploy --guided --template-file .aws-sam/build/template.yaml
```

During `--guided`, configure:
- **Stack Name**: `gift-a-way-backend-dev`
- **AWS Region**: e.g., `ap-south-1`
- **Parameter `EnvironmentName`**: `dev` (or `prod`)
- **Parameter `CorsAllowedOrigins`**: Your React Amplify URL (e.g., `https://main.xxxxxx.amplifyapp.com`)
- **Parameter `SesFromEmail`**: Your SES-verified sender email

## 4. Post-Deployment Outputs
SAM outputs:
- `ApiEndpointUrl` -> Give this base URL to the React frontend (`VITE_API_BASE_URL` / `REACT_APP_API_URL`)
- `CognitoUserPoolId` & `CognitoClientId` -> Configure frontend/backend Cognito settings
- `MainTableName` & `AssignmentsTableName` -> Provisioned DynamoDB tables with Point-in-Time Recovery enabled

## 5. Monitoring & Logs
All Lambda requests and operational errors are logged in structured JSON to CloudWatch Log Group `/aws/lambda/gift-a-way-backend-<env>` with sensitive fields automatically redacted.
