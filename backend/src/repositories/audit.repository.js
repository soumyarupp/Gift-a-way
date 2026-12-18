import crypto from 'crypto';
import db from '../config/dynamodb.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const auditRepository = {
  async logEventAction({ eventId, actorId, action, details = {} }) {
    const now = new Date().toISOString();
    const auditId = crypto.randomUUID();
    const record = {
      PK: `EVENT#${eventId}`,
      SK: `AUDIT#${now}#${auditId}`,
      entityType: 'AUDIT_LOG',
      auditId,
      eventId,
      actorId,
      action,
      details,
      createdAt: now
    };

    await db.put({
      TableName: db.tables.main,
      Item: record
    });

    return stripKeys(record);
  },

  async listAuditLogs(eventId, { limit = 50, cursor = null } = {}) {
    const params = {
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `EVENT#${eventId}`,
        ':skPrefix': 'AUDIT#'
      },
      ScanIndexForward: false,
      Limit: limit
    };

    if (cursor) {
      params.ExclusiveStartKey = cursor;
    }

    const res = await db.query(params);
    return {
      items: (res.Items || []).map(stripKeys),
      nextCursor: res.LastEvaluatedKey || null
    };
  },

  async createNotificationRecord({ eventId, recipientUserId, recipientEmail, type, drawVersion = null }) {
    const now = new Date().toISOString();
    const notificationId = `NOTIF_${crypto.randomUUID()}`;
    const record = {
      PK: `EVENT#${eventId}`,
      SK: `NOTIFICATION#${now}#${notificationId}`,
      entityType: 'NOTIFICATION',
      notificationId,
      eventId,
      recipientUserId,
      recipientEmail,
      type,
      drawVersion,
      status: 'PENDING',
      attempts: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now
    };

    await db.put({
      TableName: db.tables.main,
      Item: record
    });

    return record;
  },

  async updateNotificationStatus(record, { status, attempts, lastError = null }) {
    const now = new Date().toISOString();
    const res = await db.update({
      TableName: db.tables.main,
      Key: {
        PK: record.PK,
        SK: record.SK
      },
      UpdateExpression: 'SET #status = :status, #attempts = :attempts, #lastError = :lastError, #updatedAt = :now',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#attempts': 'attempts',
        '#lastError': 'lastError',
        '#updatedAt': 'updatedAt'
      },
      ExpressionAttributeValues: {
        ':status': status,
        ':attempts': attempts,
        ':lastError': lastError,
        ':now': now
      },
      ReturnValues: 'ALL_NEW'
    });
    return stripKeys(res.Attributes);
  },

  async listNotifications(eventId, { limit = 50 } = {}) {
    const res = await db.query({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `EVENT#${eventId}`,
        ':skPrefix': 'NOTIFICATION#'
      },
      ScanIndexForward: false,
      Limit: limit
    });
    return (res.Items || []).map(stripKeys);
  }
};

export default auditRepository;
