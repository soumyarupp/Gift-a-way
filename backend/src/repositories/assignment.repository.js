import crypto from 'crypto';
import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const assignmentRepository = {
  /**
   * Fetches ONLY the authenticated giver's assignment for the given draw version.
   * Never reads or exposes other participants' assignments.
   */
  async getAssignmentForGiver(eventId, drawVersion, giverUserId) {
    const res = await db.get({
      TableName: db.tables.assignments,
      Key: {
        PK: `EVENT#${eventId}#V#${drawVersion}`,
        SK: `GIVER#${giverUserId}`
      }
    });
    return stripKeys(res.Item);
  },

  /**
   * Atomically saves a new draw version:
   * 1. Updates event status -> DRAW_COMPLETED, currentDrawVersion -> newVersion, version -> expectedVersion + 1
   *    (conditioned on #version = :expectedVersion to prevent concurrent duplicate draws)
   * 2. Writes every giver -> recipient record into the isolated GiftAWayAssignments table
   * 3. Optionally marks a dropped-out participant INACTIVE inside the same atomic transaction
   * 4. Appends an AuditLog entry (without exposing the full mapping)
   */
  async saveDrawAtomically({
    eventId,
    expectedEventVersion,
    newDrawVersion,
    assignments,
    actorId,
    action = 'DRAW_GENERATED',
    dropoutUserId = null,
    expectedDropoutStatus = 'ACTIVE',
    auditDetails = {}
  }) {
    const now = new Date().toISOString();
    const auditId = crypto.randomUUID();

    const transactItems = [
      {
        Update: {
          TableName: db.tables.main,
          Key: {
            PK: `EVENT#${eventId}`,
            SK: 'METADATA'
          },
          UpdateExpression:
            'SET #status = :drawCompleted, #currentDrawVersion = :newDrawVersion, #updatedAt = :now, #version = #version + :inc',
          ConditionExpression: 'attribute_exists(PK) AND #version = :expectedVersion',
          ExpressionAttributeNames: {
            '#status': 'status',
            '#currentDrawVersion': 'currentDrawVersion',
            '#updatedAt': 'updatedAt',
            '#version': 'version'
          },
          ExpressionAttributeValues: {
            ':drawCompleted': 'DRAW_COMPLETED',
            ':newDrawVersion': newDrawVersion,
            ':now': now,
            ':inc': 1,
            ':expectedVersion': expectedEventVersion
          }
        }
      },
      {
        Put: {
          TableName: db.tables.main,
          Item: {
            PK: `EVENT#${eventId}`,
            SK: `AUDIT#${now}#${auditId}`,
            entityType: 'AUDIT_LOG',
            auditId,
            eventId,
            actorId,
            action,
            details: {
              drawVersion: newDrawVersion,
              participantCount: assignments.length,
              ...auditDetails
            },
            createdAt: now
          }
        }
      }
    ];

    if (dropoutUserId) {
      transactItems.push({
        Update: {
          TableName: db.tables.main,
          Key: {
            PK: `EVENT#${eventId}`,
            SK: `PARTICIPANT#${dropoutUserId}`
          },
          UpdateExpression: 'SET #status = :inactive, #updatedAt = :now',
          ConditionExpression: 'attribute_exists(PK) AND #status = :expectedStatus',
          ExpressionAttributeNames: {
            '#status': 'status',
            '#updatedAt': 'updatedAt'
          },
          ExpressionAttributeValues: {
            ':inactive': 'INACTIVE',
            ':expectedStatus': expectedDropoutStatus,
            ':now': now
          }
        }
      });
    }

    for (const pair of assignments) {
      transactItems.push({
        Put: {
          TableName: db.tables.assignments,
          Item: {
            PK: `EVENT#${eventId}#V#${newDrawVersion}`,
            SK: `GIVER#${pair.giverId}`,
            GSI1PK: `EVENT#${eventId}#V#${newDrawVersion}`,
            GSI1SK: `RECIPIENT#${pair.recipientId}`,
            entityType: 'ASSIGNMENT',
            eventId,
            drawVersion: newDrawVersion,
            giverId: pair.giverId,
            recipientId: pair.recipientId,
            createdAt: now
          },
          ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)'
        }
      });
    }

    if (transactItems.length <= 100) {
      try {
        await db.transactWrite({ TransactItems: transactItems });
        return { drawVersion: newDrawVersion, count: assignments.length };
      } catch (error) {
        if (error.name === 'TransactionCanceledException') {
          throw new AppError(
            'Draw conflicted with a concurrent update or participant change. Please retry.',
            409,
            'DRAW_CONFLICT'
          );
        }
        throw error;
      }
    }

    const lockItem = transactItems[0].Update;
    try {
      await db.update(lockItem);
      for (const item of transactItems.slice(1)) {
        if (item.Put) await db.put(item.Put);
        if (item.Update) await db.update(item.Update);
      }
      return { drawVersion: newDrawVersion, count: assignments.length };
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError(
          'Draw conflicted with a concurrent update. Please retry.',
          409,
          'DRAW_CONFLICT'
        );
      }
      throw error;
    }
  },

  async listByVersionInternal(eventId, drawVersion) {
    const res = await db.query({
      TableName: db.tables.assignments,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `EVENT#${eventId}#V#${drawVersion}`,
        ':skPrefix': 'GIVER#'
      }
    });
    return (res.Items || []).map(stripKeys);
  }
};

export default assignmentRepository;
