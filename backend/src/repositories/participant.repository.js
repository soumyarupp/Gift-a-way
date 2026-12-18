import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const participantRepository = {
  async addParticipant(eventId, userProfile, role = 'PARTICIPANT') {
    const now = new Date().toISOString();
    const record = {
      PK: `EVENT#${eventId}`,
      SK: `PARTICIPANT#${userProfile.userId}`,
      GSI1PK: `USER#${userProfile.userId}`,
      GSI1SK: `EVENT#${eventId}`,
      entityType: 'PARTICIPANT',
      eventId,
      userId: userProfile.userId,
      name: userProfile.name,
      email: userProfile.email,
      city: userProfile.city || '',
      role,
      status: 'ACTIVE',
      joinedAt: now,
      updatedAt: now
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
        throw new AppError('User is already registered in this event', 409, 'DUPLICATE_PARTICIPANT');
      }
      throw error;
    }
  },

  async findByEventAndUser(eventId, userId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: {
        PK: `EVENT#${eventId}`,
        SK: `PARTICIPANT#${userId}`
      }
    });
    return stripKeys(res.Item);
  },

  async listByEvent(eventId, { status = null, limit = 50, cursor = null } = {}) {
    const queryParams = {
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `EVENT#${eventId}`,
        ':skPrefix': 'PARTICIPANT#'
      },
      Limit: limit
    };

    if (status) {
      queryParams.FilterExpression = '#status = :status';
      queryParams.ExpressionAttributeNames = { '#status': 'status' };
      queryParams.ExpressionAttributeValues[':status'] = status;
    }

    if (cursor) {
      queryParams.ExclusiveStartKey = cursor;
    }

    const res = await db.query(queryParams);
    return {
      items: (res.Items || []).map(stripKeys),
      nextCursor: res.LastEvaluatedKey || null
    };
  },

  async listAllByEvent(eventId, { status = null } = {}) {
    const items = [];
    let cursor = null;
    do {
      const page = await this.listByEvent(eventId, { status, limit: 200, cursor });
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  },

  async listEventsForUser(userId, { limit = 50, cursor = null } = {}) {
    const queryParams = {
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `USER#${userId}`,
        ':skPrefix': 'EVENT#'
      },
      Limit: limit
    };

    if (cursor) {
      queryParams.ExclusiveStartKey = cursor;
    }

    const res = await db.query(queryParams);
    return {
      items: (res.Items || []).map(stripKeys),
      nextCursor: res.LastEvaluatedKey || null
    };
  },

  async updateDetails(eventId, userId, updates) {
    const now = new Date().toISOString();
    const expressionParts = ['#updatedAt = :updatedAt'];
    const names = { '#updatedAt': 'updatedAt' };
    const values = { ':updatedAt': now };

    for (const field of ['name', 'city']) {
      if (updates[field] !== undefined) {
        expressionParts.push(`#${field} = :${field}`);
        names[`#${field}`] = field;
        values[`:${field}`] = updates[field];
      }
    }

    try {
      const res = await db.update({
        TableName: db.tables.main,
        Key: {
          PK: `EVENT#${eventId}`,
          SK: `PARTICIPANT#${userId}`
        },
        UpdateExpression: `SET ${expressionParts.join(', ')}`,
        ConditionExpression: 'attribute_exists(PK) AND attribute_exists(SK)',
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW'
      });
      return stripKeys(res.Attributes);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('Participant record not found', 404, 'PARTICIPANT_NOT_FOUND');
      }
      throw error;
    }
  },

  async updateStatus(eventId, userId, newStatus, expectedCurrentStatus = 'ACTIVE') {
    const now = new Date().toISOString();
    try {
      const res = await db.update({
        TableName: db.tables.main,
        Key: {
          PK: `EVENT#${eventId}`,
          SK: `PARTICIPANT#${userId}`
        },
        UpdateExpression: 'SET #status = :newStatus, #updatedAt = :updatedAt',
        ConditionExpression: 'attribute_exists(PK) AND #status = :expectedStatus',
        ExpressionAttributeNames: {
          '#status': 'status',
          '#updatedAt': 'updatedAt'
        },
        ExpressionAttributeValues: {
          ':newStatus': newStatus,
          ':expectedStatus': expectedCurrentStatus,
          ':updatedAt': now
        },
        ReturnValues: 'ALL_NEW'
      });
      return stripKeys(res.Attributes);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError(
          'Participant status transition is invalid or occurred concurrently',
          409,
          'PARTICIPANT_STATUS_CONFLICT'
        );
      }
      throw error;
    }
  }
};

export default participantRepository;
