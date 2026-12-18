import crypto from 'crypto';
import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const restrictionRepository = {
  async create({ eventId, userId, cannotDrawUserId }) {
    const now = new Date().toISOString();
    const restrictionId = `REST_${crypto.randomUUID()}`;

    const record = {
      PK: `EVENT#${eventId}`,
      SK: `RESTRICTION#${userId}#${cannotDrawUserId}`,
      GSI1PK: `RESTRICTION#${restrictionId}`,
      GSI1SK: `EVENT#${eventId}`,
      entityType: 'RESTRICTION',
      restrictionId,
      eventId,
      userId,
      cannotDrawUserId,
      createdAt: now
    };

    try {
      await db.put({
        TableName: db.tables.main,
        Item: record,
        ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)'
      });
      return stripKeys(record);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('This restriction already exists', 409, 'DUPLICATE_RESTRICTION');
      }
      throw error;
    }
  },

  async findById(restrictionId, eventId) {
    const res = await db.query({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK = :sk',
      ExpressionAttributeValues: {
        ':pk': `RESTRICTION#${restrictionId}`,
        ':sk': `EVENT#${eventId}`
      },
      Limit: 1
    });
    return res.Items && res.Items.length > 0 ? stripKeys(res.Items[0]) : null;
  },

  async listByEventAndUser(eventId, userId) {
    const res = await db.query({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `EVENT#${eventId}`,
        ':skPrefix': `RESTRICTION#${userId}#`
      }
    });
    return (res.Items || []).map(stripKeys);
  },

  async listAllByEvent(eventId) {
    const items = [];
    let ExclusiveStartKey;
    do {
      const res = await db.query({
        TableName: db.tables.main,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `EVENT#${eventId}`,
          ':skPrefix': 'RESTRICTION#'
        },
        ...(ExclusiveStartKey ? { ExclusiveStartKey } : {})
      });
      items.push(...(res.Items || []).map(stripKeys));
      ExclusiveStartKey = res.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return items;
  },

  async delete(eventId, userId, cannotDrawUserId) {
    try {
      await db.delete({
        TableName: db.tables.main,
        Key: {
          PK: `EVENT#${eventId}`,
          SK: `RESTRICTION#${userId}#${cannotDrawUserId}`
        },
        ConditionExpression: 'attribute_exists(PK) AND attribute_exists(SK)'
      });
      return true;
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('Restriction not found', 404, 'RESTRICTION_NOT_FOUND');
      }
      throw error;
    }
  }
};

export default restrictionRepository;
