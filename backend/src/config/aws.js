import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { SESClient } from '@aws-sdk/client-ses';
import env from './env.js';

export const createDynamoClient = () => {
  const clientConfig = {
    region: env.awsRegion
  };

  if (env.dynamodbEndpoint) {
    clientConfig.endpoint = env.dynamodbEndpoint;
  }

  const rawClient = new DynamoDBClient(clientConfig);
  return DynamoDBDocumentClient.from(rawClient, {
    marshallOptions: {
      removeUndefinedValues: true,
      convertEmptyValues: false
    }
  });
};

export const createCognitoClient = () => {
  return new CognitoIdentityProviderClient({
    region: env.awsRegion
  });
};

export const createSesClient = () => {
  return new SESClient({
    region: env.awsRegion
  });
};
