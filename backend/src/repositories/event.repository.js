import crypto from 'crypto';
import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const eventRepository = {
  /**
   * Atomically creates the Event record, adds the organizer as the first ACTIVE participant,
   * and writes an initial audit log entry using DynamoDB TransactWriteItems.
   */
  async createWithOrganizer(eventData, organizerProfile) {
    const now = new Date().toISOString();
    const eventRecord = {
      PK: `EVENT#${eventData.eventId}`,
      SK: 'METADATA',
      GSI1PK: `INVITE#${eventData.inviteCode}`,
      GSI1SK: 'EVENT',
      GSI2PK: `ORGANIZER#${eventData.organizerId}`,
      GSI2SK: `EVENT#${now}#${eventData.eventId}`,
      entityType: 'EVENT',
      eventId: eventData.eventId,
      eventName: eventData.eventName,
      description: eventData.description || '',
      organizerId: eventData.organizerId,
      budgetMin: eventData.budgetMin,
      budgetMax: eventData.budgetMax,
      exchangeDate: eventData.exchangeDate,
      joinDeadline: eventData.joinDeadline,
      inviteCode: eventData.inviteCode,
      status: 'OPEN',
      allowReassignmentAfterDraw:
        eventData.allowReassignmentAfterDraw !== undefined ? eventData.allowReassignmentAfterDraw : true,
      drawFrozen: false,
      currentDrawVersion: 0,
      version: 1,
      createdAt: now,
      updatedAt: now
    };

    const participantRecord = {
      PK: `EVENT#${eventData.eventId}`,
      SK: `PARTICIPANT#${organizerProfile.userId}`,
      GSI1PK: `USER#${organizerProfile.userId}`,
      GSI1SK: `EVENT#${eventData.eventId}`,
      entityType: 'PARTICIPANT',
      eventId: eventData.eventId,
      userId: organizerProfile.userId,
      name: organizerProfile.name,
      email: organizerProfile.email,
      city: organizerProfile.city || '',
      role: 'ORGANIZER',
      status: 'ACTIVE',
      joinedAt: now,
      updatedAt: now
    };

    const auditRecord = {
      PK: `EVENT#${eventData.eventId}`,
      SK: `AUDIT#${now}#${crypto.randomUUID()}`,
      entityType: 'AUDIT_LOG',
      auditId: crypto.randomUUID(),
      eventId: eventData.eventId,
      actorId: organizerProfile.userId,
      action: 'EVENT_CREATED',
      details: { eventName: eventData.eventName },
      createdAt: now
    };

    try {
      await db.transactWrite({
        TransactItems: [
          {
            Put: {
              TableName: db.tables.main,
              Item: eventRecord,
              ConditionExpression: 'attribute_not_exists(PK)'
            }
          },
          {
            Put: {
              TableName: db.tables.main,
              Item: participantRecord,
              ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)'
            }
          },
          {
            Put: {
              TableName: db.tables.main,
              Item: auditRecord
            }
          }
        ]
      });

      return stripKeys(eventRecord);
    } catch (error) {
      if (error.name === 'TransactionCanceledException') {
        throw new AppError('Event creation conflicted with an existing record', 409, 'EVENT_CONFLICT');
      }
      throw error;
    }
  },

  async findById(eventId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: {
        PK: `EVENT#${eventId}`,
        SK: 'METADATA'
      }
    });
    return stripKeys(res.Item);
  },

  async findByInviteCode(inviteCode) {
    const res = await db.query({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK = :sk',
      ExpressionAttributeValues: {
        ':pk': `INVITE#${inviteCode.toUpperCase()}`,
        ':sk': 'EVENT'
      },
      Limit: 1
    });
    return res.Items && res.Items.length > 0 ? stripKeys(res.Items[0]) : null;
  },

  async update(eventId, updates, expectedVersion) {
    const now = new Date().toISOString();
    const expressionParts = ['#updatedAt = :updatedAt', '#version = #version + :inc'];
    const names = { '#updatedAt': 'updatedAt', '#version': 'version' };
    const values = { ':updatedAt': now, ':inc': 1, ':expectedVersion': expectedVersion };

    const allowedFields = [
      'eventName',
      'description',
      'budgetMin',
      'budgetMax',
      'exchangeDate',
      'joinDeadline',
      'status',
      'allowReassignmentAfterDraw',
      'drawFrozen',
      'currentDrawVersion'
    ];

    for (const field of allowedFields) {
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
          SK: 'METADATA'
        },
        UpdateExpression: `SET ${expressionParts.join(', ')}`,
        ConditionExpression: 'attribute_exists(PK) AND #version = :expectedVersion',
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW'
      });
      return stripKeys(res.Attributes);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError(
          'Event was modified concurrently or does not exist. Please retry.',
          409,
          'EVENT_VERSION_CONFLICT'
        );
      }
      throw error;
    }
  }
};

export default eventRepository;
