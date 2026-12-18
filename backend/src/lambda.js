import serverless from 'serverless-http';
import app from './app.js';

const expressHandler = serverless(app);

/**
 * AWS Lambda handler wrapping the shared Express.js application.
 * Used by Amazon API Gateway in AWS SAM deployments.
 */
export const handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  return expressHandler(event, context);
};
