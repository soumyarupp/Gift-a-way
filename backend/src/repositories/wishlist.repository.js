import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const wishlistRepository = {
  async getByEventAndUser(eventId, userId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: {
        PK: `EVENT#${eventId}`,
        SK: `WISHLIST#${userId}`
      }
    });
    return stripKeys(res.Item);
  },

  async upsert(eventId, userId, items, expectedVersion = null) {
    const now = new Date().toISOString();
    const nextVersion = expectedVersion === null ? 1 : expectedVersion + 1;

    const record = {
      PK: `EVENT#${eventId}`,
      SK: `WISHLIST#${userId}`,
      entityType: 'WISHLIST',
      eventId,
      userId,
      items,
      version: nextVersion,
      updatedAt: now
    };

    const params = {
      TableName: db.tables.main,
      Item: record
    };

    if (expectedVersion === null) {
      params.ConditionExpression = 'attribute_not_exists(PK) AND attribute_not_exists(SK)';
    } else {
      params.ConditionExpression = 'attribute_exists(PK) AND #version = :expectedVersion';
      params.ExpressionAttributeNames = { '#version': 'version' };
      params.ExpressionAttributeValues = { ':expectedVersion': expectedVersion };
    }

    try {
      await db.put(params);
      return stripKeys(record);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError(
          'Wishlist was updated concurrently. Please retry.',
          409,
          'WISHLIST_VERSION_CONFLICT'
        );
      }
      throw error;
    }
  }
};

export default wishlistRepository;
