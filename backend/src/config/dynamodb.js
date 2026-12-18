import {
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  TransactWriteCommand
} from '@aws-sdk/lib-dynamodb';
import env from './env.js';
import { createDynamoClient } from './aws.js';
import { localStore } from './localStore.js';

let awsDocClient = null;

const getAwsDocClient = () => {
  if (!awsDocClient) {
    awsDocClient = createDynamoClient();
  }
  return awsDocClient;
};

/**
 * Unified database gateway exposing DynamoDB DocumentClient operations.
 * Uses Amazon DynamoDB in AWS mode and the faithful LocalDynamoStore in local/test mode.
 */
const db = {
  tables: {
    main: env.dynamodbMainTable,
    assignments: env.dynamodbAssignmentsTable
  },

  async get(params) {
    if (env.storageMode === 'local') {
      return localStore.get(params);
    }
    return getAwsDocClient().send(new GetCommand(params));
  },

  async put(params) {
    if (env.storageMode === 'local') {
      return localStore.put(params);
    }
    return getAwsDocClient().send(new PutCommand(params));
  },

  async update(params) {
    if (env.storageMode === 'local') {
      return localStore.update(params);
    }
    return getAwsDocClient().send(new UpdateCommand(params));
  },

  async delete(params) {
    if (env.storageMode === 'local') {
      return localStore.delete(params);
    }
    return getAwsDocClient().send(new DeleteCommand(params));
  },

  async query(params) {
    if (env.storageMode === 'local') {
      return localStore.query(params);
    }
    return getAwsDocClient().send(new QueryCommand(params));
  },

  async transactWrite(params) {
    if (env.storageMode === 'local') {
      return localStore.transactWrite(params);
    }
    return getAwsDocClient().send(new TransactWriteCommand(params));
  }
};

export default db;
