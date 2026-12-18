import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parseList = (value, fallback = []) => {
  if (!value) return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const isTestEnv = process.env.NODE_ENV === 'test';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:3000',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigins: parseList(process.env.CORS_ORIGINS, ['http://localhost:5173', 'http://localhost:3000']),

  // Execution modes: 'aws' uses live AWS SDK v3 services; 'local' uses local adapters/mocks
  storageMode: isTestEnv ? 'local' : process.env.STORAGE_MODE || (process.env.AWS_LAMBDA_FUNCTION_NAME ? 'aws' : 'local'),
  authMode: isTestEnv ? 'local' : process.env.AUTH_MODE || (process.env.AWS_LAMBDA_FUNCTION_NAME ? 'aws' : 'local'),
  emailMode: isTestEnv ? 'local' : process.env.EMAIL_MODE || (process.env.AWS_LAMBDA_FUNCTION_NAME ? 'aws' : 'local'),

  awsRegion: process.env.AWS_REGION || 'ap-south-1',
  dynamodbEndpoint: process.env.DYNAMODB_ENDPOINT || '',
  dynamodbMainTable: process.env.DYNAMODB_MAIN_TABLE || 'GiftAWayMain',
  dynamodbAssignmentsTable: process.env.DYNAMODB_ASSIGNMENTS_TABLE || 'GiftAWayAssignments',

  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
  cognitoClientSecret: process.env.COGNITO_CLIENT_SECRET || '',
  localJwtSecret: process.env.LOCAL_JWT_SECRET || 'gift-a-way-local-dev-secret-key',

  sesFromEmail: process.env.SES_FROM_EMAIL || 'noreply@gift-a-way.example.com',
  sesReplyToEmail: process.env.SES_REPLY_TO_EMAIL || 'support@gift-a-way.example.com',

  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  logLevel: process.env.LOG_LEVEL || 'info'
};

export default env;
