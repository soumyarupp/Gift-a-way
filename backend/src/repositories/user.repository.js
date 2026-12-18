import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const userRepository = {
  async create(user) {
    const now = new Date().toISOString();
    const normalizedEmail = user.email.toLowerCase();
    const record = {
      PK: `USER#${user.userId}`,
      SK: 'PROFILE',
      GSI1PK: `EMAIL#${normalizedEmail}`,
      GSI1SK: 'USER',
      entityType: 'USER',
      userId: user.userId,
      name: user.name,
      email: normalizedEmail,
      city: user.city || '',
      createdAt: user.createdAt || now,
      updatedAt: now
    };

    try {
      await db.put({
        TableName: db.tables.main,
        Item: record,
        ConditionExpression: 'attribute_not_exists(PK)'
      });
      return stripKeys(record);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('User profile already exists', 409, 'USER_ALREADY_EXISTS');
      }
      throw error;
    }
  },

  async findById(userId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: {
        PK: `USER#${userId}`,
        SK: 'PROFILE'
      }
    });
    return stripKeys(res.Item);
  },

  async findByEmail(email) {
    const normalizedEmail = email.toLowerCase();
    const res = await db.query({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK = :sk',
      ExpressionAttributeValues: {
        ':pk': `EMAIL#${normalizedEmail}`,
        ':sk': 'USER'
      },
      Limit: 1
    });
    return res.Items && res.Items.length > 0 ? stripKeys(res.Items[0]) : null;
  },

  async updateProfile(userId, updates) {
    const now = new Date().toISOString();
    const expressionParts = ['#updatedAt = :updatedAt'];
    const names = { '#updatedAt': 'updatedAt' };
    const values = { ':updatedAt': now };

    if (updates.name !== undefined) {
      expressionParts.push('#name = :name');
      names['#name'] = 'name';
      values[':name'] = updates.name;
    }

    if (updates.city !== undefined) {
      expressionParts.push('#city = :city');
      names['#city'] = 'city';
      values[':city'] = updates.city;
    }

    try {
      const res = await db.update({
        TableName: db.tables.main,
        Key: {
          PK: `USER#${userId}`,
          SK: 'PROFILE'
        },
        UpdateExpression: `SET ${expressionParts.join(', ')}`,
        ConditionExpression: 'attribute_exists(PK)',
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW'
      });
      return stripKeys(res.Attributes);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('User profile not found', 404, 'USER_NOT_FOUND');
      }
      throw error;
    }
  }
};

export default userRepository;
