import crypto from 'crypto';
import db from '../config/dynamodb.js';
import AppError from '../utils/AppError.js';
import { stripDynamoKeys as stripKeys } from '../utils/dynamoHelpers.js';

const queryAll = async (params) => {
  const items = [];
  let ExclusiveStartKey;
  do {
    const res = await db.query({
      ...params,
      ...(ExclusiveStartKey ? { ExclusiveStartKey } : {})
    });
    items.push(...(res.Items || []).map(stripKeys));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
};

export const v1Repository = {
  // ---- SEED MARKER (local/test mode only) ----
  async isLocalSeeded() {
    const res = await db.get({
      TableName: db.tables.main,
      Key: { PK: 'V1META#SEEDED', SK: 'METADATA' }
    });
    return Boolean(res.Item);
  },

  async markLocalSeeded() {
    await db.put({
      TableName: db.tables.main,
      Item: { PK: 'V1META#SEEDED', SK: 'METADATA', seededAt: new Date().toISOString() }
    });
  },

  // ---- USERS ----
  async findUserById(userId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1USER#${userId}`, SK: 'PROFILE' }
    });
    return stripKeys(res.Item);
  },

  async findUserByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    const res = await db.query({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND GSI1SK = :sk',
      ExpressionAttributeValues: {
        ':pk': `V1EMAIL#${normalized}`,
        ':sk': 'USER'
      },
      Limit: 1
    });
    return res.Items && res.Items.length > 0 ? stripKeys(res.Items[0]) : null;
  },

  async createUser(user, { allowOverwrite = false } = {}) {
    const now = new Date().toISOString();
    const normalizedEmail = user.email.toLowerCase();
    const record = {
      PK: `V1USER#${user.id}`,
      SK: 'PROFILE',
      GSI1PK: `V1EMAIL#${normalizedEmail}`,
      GSI1SK: 'USER',
      entityType: 'V1_USER',
      id: user.id,
      name: user.name,
      email: normalizedEmail,
      role: user.role || 'participant',
      department: user.department || 'Holiday Guest',
      bio: user.bio || 'Joined Gift-A-Way for the 2026 Holiday Season.',
      giftPreferences: user.giftPreferences || '',
      avatarInitials: user.avatarInitials,
      cognitoSub: user.cognitoSub || user.id,
      createdAt: user.createdAt || now,
      updatedAt: now
    };

    try {
      await db.put({
        TableName: db.tables.main,
        Item: record,
        ...(allowOverwrite ? {} : { ConditionExpression: 'attribute_not_exists(PK)' })
      });
      return stripKeys(record);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('An account with this user ID already exists', 409, 'USER_EXISTS');
      }
      throw error;
    }
  },

  async updateUser(userId, updates) {
    const now = new Date().toISOString();
    const parts = ['#updatedAt = :updatedAt'];
    const names = { '#updatedAt': 'updatedAt' };
    const values = { ':updatedAt': now };

    for (const field of ['name', 'department', 'bio', 'giftPreferences', 'avatarInitials']) {
      if (updates[field] !== undefined) {
        parts.push(`#${field} = :${field}`);
        names[`#${field}`] = field;
        values[`:${field}`] = updates[field];
      }
    }

    try {
      const res = await db.update({
        TableName: db.tables.main,
        Key: { PK: `V1USER#${userId}`, SK: 'PROFILE' },
        UpdateExpression: `SET ${parts.join(', ')}`,
        ConditionExpression: 'attribute_exists(PK)',
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW'
      });
      return stripKeys(res.Attributes);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('User account not found', 404, 'USER_NOT_FOUND');
      }
      throw error;
    }
  },

  // ---- EVENTS ----
  async getEventById(eventId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${eventId}`, SK: 'METADATA' }
    });
    return stripKeys(res.Item);
  },

  async getEventByInviteCode(inviteCode) {
    const codeUpper = String(inviteCode || '').trim().toUpperCase();
    const idx = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1INVITE#${codeUpper}`, SK: 'METADATA' }
    });
    if (!idx.Item?.eventId) return null;
    return this.getEventById(idx.Item.eventId);
  },

  async listEventsForOrganizer(organizerId) {
    return queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI2',
      KeyConditionExpression: 'GSI2PK = :pk',
      ExpressionAttributeValues: {
        ':pk': `V1ORGANIZER#${organizerId}`
      },
      ScanIndexForward: false
    });
  },

  async listAllEvents() {
    return queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk',
      ExpressionAttributeValues: {
        ':pk': 'V1EVENTS'
      },
      ScanIndexForward: false
    });
  },

  async createEvent(event) {
    const createdAt = event.createdAt || new Date().toISOString();
    const codeUpper = event.inviteCode.toUpperCase();
    const record = {
      PK: `V1EVENT#${event.id}`,
      SK: 'METADATA',
      GSI1PK: 'V1EVENTS',
      GSI1SK: `${createdAt}#${event.id}`,
      GSI2PK: `V1ORGANIZER#${event.organizerId}`,
      GSI2SK: `${createdAt}#${event.id}`,
      entityType: 'V1_EVENT',
      ...event,
      inviteCode: codeUpper,
      version: event.version || 1,
      currentDrawVersion: event.currentDrawVersion || 0,
      createdAt,
      updatedAt: createdAt
    };

    const inviteRecord = {
      PK: `V1INVITE#${codeUpper}`,
      SK: 'METADATA',
      entityType: 'V1_INVITE',
      eventId: event.id,
      inviteCode: codeUpper,
      createdAt
    };

    try {
      await db.transactWrite({
        TransactItems: [
          {
            Put: {
              TableName: db.tables.main,
              Item: record,
              ConditionExpression: 'attribute_not_exists(PK)'
            }
          },
          {
            Put: {
              TableName: db.tables.main,
              Item: inviteRecord,
              ConditionExpression: 'attribute_not_exists(PK)'
            }
          }
        ]
      });
      return stripKeys(record);
    } catch (error) {
      if (error.name === 'TransactionCanceledException') {
        throw new AppError('Event creation conflicted with an existing invite code or ID', 409, 'EVENT_CONFLICT');
      }
      throw error;
    }
  },

  async updateEvent(eventId, updates, expectedVersion = null) {
    const now = new Date().toISOString();
    const parts = ['#updatedAt = :updatedAt', '#version = #version + :inc'];
    const names = { '#updatedAt': 'updatedAt', '#version': 'version' };
    const values = { ':updatedAt': now, ':inc': 1 };

    const fields = [
      'name',
      'description',
      'eventDate',
      'registrationDeadline',
      'minBudget',
      'maxBudget',
      'participantLimit',
      'location',
      'status',
      'participantCount',
      'wishlistCompletedCount',
      'matchingCompleted',
      'currentDrawVersion'
    ];

    for (const field of fields) {
      if (updates[field] !== undefined) {
        parts.push(`#${field} = :${field}`);
        names[`#${field}`] = field;
        values[`:${field}`] = updates[field];
      }
    }

    let conditionExpression = 'attribute_exists(PK)';
    if (expectedVersion !== null && expectedVersion !== undefined) {
      conditionExpression = 'attribute_exists(PK) AND #version = :expectedVersion';
      values[':expectedVersion'] = expectedVersion;
    }

    try {
      const res = await db.update({
        TableName: db.tables.main,
        Key: { PK: `V1EVENT#${eventId}`, SK: 'METADATA' },
        UpdateExpression: `SET ${parts.join(', ')}`,
        ConditionExpression: conditionExpression,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW'
      });
      return stripKeys(res.Attributes);
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('Event was modified concurrently or not found', 409, 'EVENT_VERSION_CONFLICT');
      }
      throw error;
    }
  },

  async deleteEventCascade(event) {
    let ExclusiveStartKey;
    do {
      const res = await db.query({
        TableName: db.tables.main,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': `V1EVENT#${event.id}` },
        ...(ExclusiveStartKey ? { ExclusiveStartKey } : {})
      });
      for (const raw of res.Items || []) {
        if (raw.entityType === 'V1_NOTIFICATION' && raw.id) {
          await db.delete({
            TableName: db.tables.main,
            Key: { PK: `V1NOTIF_PTR#${raw.id}`, SK: 'METADATA' }
          });
        }
        await db.delete({
          TableName: db.tables.main,
          Key: { PK: raw.PK, SK: raw.SK }
        });
      }
      ExclusiveStartKey = res.LastEvaluatedKey;
    } while (ExclusiveStartKey);

    if (event.inviteCode) {
      await db.delete({
        TableName: db.tables.main,
        Key: { PK: `V1INVITE#${event.inviteCode.toUpperCase()}`, SK: 'METADATA' }
      });
    }

    if (event.currentDrawVersion > 0) {
      for (let v = 1; v <= event.currentDrawVersion; v += 1) {
        let assignCursor;
        do {
          const res = await db.query({
            TableName: db.tables.assignments,
            KeyConditionExpression: 'PK = :pk',
            ExpressionAttributeValues: { ':pk': `V1EVENT#${event.id}#V#${v}` },
            ...(assignCursor ? { ExclusiveStartKey: assignCursor } : {})
          });
          for (const raw of res.Items || []) {
            await db.delete({
              TableName: db.tables.assignments,
              Key: { PK: raw.PK, SK: raw.SK }
            });
          }
          assignCursor = res.LastEvaluatedKey;
        } while (assignCursor);
      }
    }
  },

  // ---- PARTICIPANTS ----
  async listParticipants(eventId) {
    return queryAll({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1EVENT#${eventId}`,
        ':skPrefix': 'PARTICIPANT#'
      }
    });
  },

  async getParticipantById(eventId, participantId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${eventId}`, SK: `PARTICIPANT#${participantId}` }
    });
    return stripKeys(res.Item);
  },

  async listParticipationsForUser(user) {
    const emailLower = user.email.toLowerCase();
    const byEmail = await queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1PART_EMAIL#${emailLower}`,
        ':skPrefix': 'EVENT#'
      }
    });

    const byUserId = await queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI2',
      KeyConditionExpression: 'GSI2PK = :pk AND begins_with(GSI2SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1PART_USER#${user.id}`,
        ':skPrefix': 'EVENT#'
      }
    });

    const map = new Map();
    for (const p of [...byEmail, ...byUserId]) {
      map.set(`${p.eventId}:${p.id}`, p);
    }
    return Array.from(map.values());
  },

  async putParticipant(participant, { requireNotExists = false } = {}) {
    const emailLower = participant.email.toLowerCase();
    const record = {
      PK: `V1EVENT#${participant.eventId}`,
      SK: `PARTICIPANT#${participant.id}`,
      GSI1PK: `V1PART_EMAIL#${emailLower}`,
      GSI1SK: `EVENT#${participant.eventId}`,
      ...(participant.userId
        ? {
            GSI2PK: `V1PART_USER#${participant.userId}`,
            GSI2SK: `EVENT#${participant.eventId}`
          }
        : {}),
      entityType: 'V1_PARTICIPANT',
      ...participant,
      email: emailLower
    };

    await db.put({
      TableName: db.tables.main,
      Item: record,
      ...(requireNotExists ? { ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)' } : {})
    });
    return stripKeys(record);
  },

  async deleteParticipant(eventId, participantId) {
    await db.delete({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${eventId}`, SK: `PARTICIPANT#${participantId}` }
    });
    await db.delete({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${eventId}`, SK: `WISHLIST#${participantId}` }
    });
    const restrictions = await this.listRestrictions(eventId);
    for (const r of restrictions) {
      if (r.giverId === participantId || r.recipientId === participantId) {
        await this.deleteRestriction(eventId, r.id);
      }
    }
  },

  async recalculateEventCounts(eventId) {
    const event = await this.getEventById(eventId);
    if (!event) return null;
    const participants = await this.listParticipants(eventId);
    const active = participants.filter((p) => p.registrationStatus !== 'Withdrawn');
    const completedWishlists = active.filter((p) => p.wishlistStatus === 'Completed').length;

    return this.updateEvent(eventId, {
      participantCount: active.length,
      wishlistCompletedCount: completedWishlists,
      matchingCompleted: Boolean(event.currentDrawVersion > 0 || event.matchingCompleted)
    });
  },

  // ---- RESTRICTIONS ----
  async listRestrictions(eventId) {
    return queryAll({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1EVENT#${eventId}`,
        ':skPrefix': 'RESTRICTION#'
      }
    });
  },

  async addRestriction(restriction) {
    const record = {
      PK: `V1EVENT#${restriction.eventId}`,
      SK: `RESTRICTION#${restriction.id}`,
      entityType: 'V1_RESTRICTION',
      ...restriction
    };
    await db.put({
      TableName: db.tables.main,
      Item: record,
      ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)'
    });
    return stripKeys(record);
  },

  async deleteRestriction(eventId, restrictionId) {
    await db.delete({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${eventId}`, SK: `RESTRICTION#${restrictionId}` }
    });
  },

  // ---- WISHLISTS ----
  async getWishlist(eventId, participantId) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${eventId}`, SK: `WISHLIST#${participantId}` }
    });
    return stripKeys(res.Item);
  },

  async saveWishlist(eventId, participantId, items) {
    const record = {
      PK: `V1EVENT#${eventId}`,
      SK: `WISHLIST#${participantId}`,
      entityType: 'V1_WISHLIST',
      eventId,
      participantId,
      items,
      updatedAt: new Date().toISOString()
    };
    await db.put({ TableName: db.tables.main, Item: record });
    return stripKeys(record);
  },

  // ---- ASSIGNMENTS (Isolated GiftAWayAssignments Table) ----
  async getAssignmentForGiver(eventId, drawVersion, giverParticipantId) {
    if (!drawVersion || drawVersion < 1) return null;
    const res = await db.get({
      TableName: db.tables.assignments,
      Key: {
        PK: `V1EVENT#${eventId}#V#${drawVersion}`,
        SK: `GIVER#${giverParticipantId}`
      }
    });
    return stripKeys(res.Item);
  },

  async listAssignmentsForVersion(eventId, drawVersion) {
    if (!drawVersion || drawVersion < 1) return [];
    return queryAll({
      TableName: db.tables.assignments,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1EVENT#${eventId}#V#${drawVersion}`,
        ':skPrefix': 'GIVER#'
      }
    });
  },

  async markAssignmentRevealed(eventId, drawVersion, giverParticipantId) {
    const now = new Date().toISOString();
    await db.update({
      TableName: db.tables.assignments,
      Key: {
        PK: `V1EVENT#${eventId}#V#${drawVersion}`,
        SK: `GIVER#${giverParticipantId}`
      },
      UpdateExpression: 'SET #isRevealed = :trueVal, #revealedAt = :now',
      ConditionExpression: 'attribute_exists(PK) AND attribute_exists(SK)',
      ExpressionAttributeNames: {
        '#isRevealed': 'isRevealed',
        '#revealedAt': 'revealedAt'
      },
      ExpressionAttributeValues: {
        ':trueVal': true,
        ':now': now
      }
    });
  },

  async saveDrawAtomically({
    event,
    assignmentsMap,
    nextStatus,
    matchingHistoryEntry,
    reassignmentHistoryEntry = null,
    withdrawParticipantId = null,
    organizerId
  }) {
    const now = new Date().toISOString();
    const newDrawVersion = (event.currentDrawVersion || 0) + 1;
    const pairs = Object.entries(assignmentsMap);

    const transactItems = [
      {
        Update: {
          TableName: db.tables.main,
          Key: { PK: `V1EVENT#${event.id}`, SK: 'METADATA' },
          UpdateExpression:
            'SET #matchingCompleted = :trueVal, #currentDrawVersion = :newVer, #status = :nextStatus, #updatedAt = :now, #version = #version + :inc',
          ConditionExpression: 'attribute_exists(PK) AND #version = :expectedVersion',
          ExpressionAttributeNames: {
            '#matchingCompleted': 'matchingCompleted',
            '#currentDrawVersion': 'currentDrawVersion',
            '#status': 'status',
            '#updatedAt': 'updatedAt',
            '#version': 'version'
          },
          ExpressionAttributeValues: {
            ':trueVal': true,
            ':newVer': newDrawVersion,
            ':nextStatus': nextStatus,
            ':now': now,
            ':inc': 1,
            ':expectedVersion': event.version
          }
        }
      },
      {
        Put: {
          TableName: db.tables.main,
          Item: {
            PK: `V1EVENT#${event.id}`,
            SK: `MATCHHIST#${matchingHistoryEntry.runAt}#${matchingHistoryEntry.id}`,
            entityType: 'V1_MATCH_HISTORY',
            ...matchingHistoryEntry
          }
        }
      }
    ];

    if (reassignmentHistoryEntry) {
      transactItems.push({
        Put: {
          TableName: db.tables.main,
          Item: {
            PK: `V1EVENT#${event.id}`,
            SK: `REASSIGNHIST#${reassignmentHistoryEntry.timestamp}#${reassignmentHistoryEntry.id}`,
            GSI2PK: `V1ORG_REASSIGN#${organizerId}`,
            GSI2SK: `${reassignmentHistoryEntry.timestamp}#${reassignmentHistoryEntry.id}`,
            entityType: 'V1_REASSIGN_HISTORY',
            ...reassignmentHistoryEntry
          }
        }
      });
    }

    if (withdrawParticipantId) {
      transactItems.push({
        Update: {
          TableName: db.tables.main,
          Key: { PK: `V1EVENT#${event.id}`, SK: `PARTICIPANT#${withdrawParticipantId}` },
          UpdateExpression: 'SET #regStatus = :withdrawn',
          ConditionExpression: 'attribute_exists(PK) AND #regStatus <> :withdrawn',
          ExpressionAttributeNames: {
            '#regStatus': 'registrationStatus'
          },
          ExpressionAttributeValues: {
            ':withdrawn': 'Withdrawn'
          }
        }
      });
    }

    for (const [giverId, recipientId] of pairs) {
      transactItems.push({
        Put: {
          TableName: db.tables.assignments,
          Item: {
            PK: `V1EVENT#${event.id}#V#${newDrawVersion}`,
            SK: `GIVER#${giverId}`,
            GSI1PK: `V1EVENT#${event.id}#V#${newDrawVersion}`,
            GSI1SK: `RECIPIENT#${recipientId}`,
            entityType: 'V1_ASSIGNMENT',
            eventId: event.id,
            drawVersion: newDrawVersion,
            giverId,
            recipientId,
            isRevealed: false,
            createdAt: now
          },
          ConditionExpression: 'attribute_not_exists(PK) AND attribute_not_exists(SK)'
        }
      });
    }

    if (transactItems.length <= 100) {
      try {
        await db.transactWrite({ TransactItems: transactItems });
        return newDrawVersion;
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

    const lockUpdate = transactItems[0].Update;
    try {
      await db.update(lockUpdate);
      for (const item of transactItems.slice(1)) {
        if (item.Put) await db.put(item.Put);
        if (item.Update) await db.update(item.Update);
      }
      return newDrawVersion;
    } catch (error) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new AppError('Draw conflicted with a concurrent update. Please retry.', 409, 'DRAW_CONFLICT');
      }
      throw error;
    }
  },

  // ---- HISTORY ----
  async addMatchingHistory(entry) {
    await db.put({
      TableName: db.tables.main,
      Item: {
        PK: `V1EVENT#${entry.eventId}`,
        SK: `MATCHHIST#${entry.runAt}#${entry.id}`,
        entityType: 'V1_MATCH_HISTORY',
        ...entry
      }
    });
  },

  async listMatchingHistory(eventId) {
    return queryAll({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1EVENT#${eventId}`,
        ':skPrefix': 'MATCHHIST#'
      },
      ScanIndexForward: false
    });
  },

  async addReassignmentHistory(entry, organizerId) {
    await db.put({
      TableName: db.tables.main,
      Item: {
        PK: `V1EVENT#${entry.eventId}`,
        SK: `REASSIGNHIST#${entry.timestamp}#${entry.id}`,
        GSI2PK: `V1ORG_REASSIGN#${organizerId}`,
        GSI2SK: `${entry.timestamp}#${entry.id}`,
        entityType: 'V1_REASSIGN_HISTORY',
        ...entry
      }
    });
  },

  async listReassignmentHistoryForEvent(eventId) {
    return queryAll({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1EVENT#${eventId}`,
        ':skPrefix': 'REASSIGNHIST#'
      },
      ScanIndexForward: false
    });
  },

  async listReassignmentHistoryForOrganizer(organizerId) {
    return queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI2',
      KeyConditionExpression: 'GSI2PK = :pk',
      ExpressionAttributeValues: {
        ':pk': `V1ORG_REASSIGN#${organizerId}`
      },
      ScanIndexForward: false
    });
  },

  // ---- NOTIFICATIONS ----
  async addNotification(item, organizerId) {
    const sk = `NOTIF#${item.sentAt}#${item.id}`;
    const emailLower = item.recipientEmail.toLowerCase();
    await db.put({
      TableName: db.tables.main,
      Item: {
        PK: `V1EVENT#${item.eventId}`,
        SK: sk,
        GSI1PK: `V1NOTIF_EMAIL#${emailLower}`,
        GSI1SK: `${item.sentAt}#${item.id}`,
        GSI2PK: `V1NOTIF_ORG#${organizerId}`,
        GSI2SK: `${item.sentAt}#${item.id}`,
        entityType: 'V1_NOTIFICATION',
        ...item
      }
    });
    await db.put({
      TableName: db.tables.main,
      Item: {
        PK: `V1NOTIF_PTR#${item.id}`,
        SK: 'METADATA',
        eventId: item.eventId,
        targetSk: sk,
        recipientEmail: emailLower,
        organizerId
      }
    });
    return item;
  },

  async listNotificationsForEmail(email) {
    return queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk',
      ExpressionAttributeValues: {
        ':pk': `V1NOTIF_EMAIL#${email.toLowerCase()}`
      },
      ScanIndexForward: false
    });
  },

  async listNotificationsForOrganizer(organizerId) {
    return queryAll({
      TableName: db.tables.main,
      IndexName: 'GSI2',
      KeyConditionExpression: 'GSI2PK = :pk',
      ExpressionAttributeValues: {
        ':pk': `V1NOTIF_ORG#${organizerId}`
      },
      ScanIndexForward: false
    });
  },

  async listNotificationsForEvent(eventId) {
    return queryAll({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': `V1EVENT#${eventId}`,
        ':skPrefix': 'NOTIF#'
      },
      ScanIndexForward: false
    });
  },

  async markNotificationRead(id, requestingUser) {
    const ptrRes = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1NOTIF_PTR#${id}`, SK: 'METADATA' }
    });
    const ptr = ptrRes.Item;
    if (!ptr) return;

    if (
      requestingUser.role === 'participant' &&
      ptr.recipientEmail !== requestingUser.email.toLowerCase()
    ) {
      throw new AppError('You can only mark your own notifications as read', 403, 'FORBIDDEN');
    }
    if (requestingUser.role === 'organizer' && ptr.organizerId !== requestingUser.id) {
      throw new AppError('You can only modify notifications for your own events', 403, 'FORBIDDEN');
    }

    await db.update({
      TableName: db.tables.main,
      Key: { PK: `V1EVENT#${ptr.eventId}`, SK: ptr.targetSk },
      UpdateExpression: 'SET #read = :trueVal',
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeNames: { '#read': 'read' },
      ExpressionAttributeValues: { ':trueVal': true }
    });
  },

  // ---- ACTIVITY & SETTINGS & TELEMETRY ----
  async addActivity(organizerId, title, description, category) {
    const timestamp = new Date().toISOString();
    const id = `act-${crypto.randomUUID().slice(0, 8)}`;
    const item = {
      PK: `V1ACTIVITY#${organizerId}`,
      SK: `${timestamp}#${id}`,
      entityType: 'V1_ACTIVITY',
      id,
      title,
      description,
      timestamp,
      category
    };
    await db.put({ TableName: db.tables.main, Item: item });
    return stripKeys(item);
  },

  async listActivityForOrganizer(organizerId, limit = 30) {
    const res = await db.query({
      TableName: db.tables.main,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': `V1ACTIVITY#${organizerId}` },
      ScanIndexForward: false,
      Limit: limit
    });
    return (res.Items || []).map(stripKeys);
  },

  async getOrganizerSettings(userId, fallbackName) {
    const res = await db.get({
      TableName: db.tables.main,
      Key: { PK: `V1SETTINGS#${userId}`, SK: 'METADATA' }
    });
    if (res.Item) return stripKeys(res.Item);
    return {
      displayName: fallbackName || 'Organizer',
      organization: 'Gift-A-Way Exchange',
      defaultMinBudget: 25,
      defaultMaxBudget: 60,
      defaultParticipantLimit: 25,
      autoSendWishlistReminders: true,
      emailNotificationsEnabled: true,
      requireEmailVerification: true,
      twoFactorReminder: true
    };
  },

  async saveOrganizerSettings(userId, settings) {
    const record = {
      PK: `V1SETTINGS#${userId}`,
      SK: 'METADATA',
      entityType: 'V1_SETTINGS',
      ...settings
    };
    await db.put({ TableName: db.tables.main, Item: record });
    return stripKeys(record);
  },

  async recordTelemetryMetric({ isError = false, durationMs = 0 }) {
    try {
      await db.update({
        TableName: db.tables.main,
        Key: { PK: 'V1TELEMETRY#GLOBAL', SK: 'COUNTERS' },
        UpdateExpression:
          'SET #reqs = if_not_exists(#reqs, :zero) + :one, #errs = if_not_exists(#errs, :zero) + :errInc, #lat = if_not_exists(#lat, :zero) + :dur',
        ExpressionAttributeNames: {
          '#reqs': 'liveRequests',
          '#errs': 'liveErrors',
          '#lat': 'totalLatencyMs'
        },
        ExpressionAttributeValues: {
          ':zero': 0,
          ':one': 1,
          ':errInc': isError ? 1 : 0,
          ':dur': Math.max(0, Math.round(durationMs))
        }
      });
    } catch {
      // Best-effort telemetry; never fail HTTP requests
    }
  },

  async addLog(level, service, message) {
    try {
      const timestamp = new Date().toISOString();
      const id = `log-${crypto.randomUUID().slice(0, 8)}`;
      await db.put({
        TableName: db.tables.main,
        Item: {
          PK: 'V1TELEMETRY#GLOBAL',
          SK: `LOG#${timestamp}#${id}`,
          entityType: 'V1_LOG',
          id,
          level,
          service,
          message,
          timestamp
        }
      });
    } catch {
      // Best-effort
    }
  },

  async addLambdaRun(functionName, status, durationMs, memoryMb = 256) {
    try {
      const timestamp = new Date().toISOString();
      const id = `lam-${crypto.randomUUID().slice(0, 8)}`;
      await db.put({
        TableName: db.tables.main,
        Item: {
          PK: 'V1TELEMETRY#GLOBAL',
          SK: `LAMBDA#${timestamp}#${id}`,
          entityType: 'V1_LAMBDA_RUN',
          id,
          functionName,
          status,
          durationMs,
          memoryMb,
          timestamp,
          requestId: `req-${crypto.randomUUID().slice(0, 12)}`
        }
      });
    } catch {
      // Best-effort
    }
  },

  async getTelemetrySnapshot() {
    const [countersRes, logsRes, lambdasRes] = await Promise.all([
      db.get({ TableName: db.tables.main, Key: { PK: 'V1TELEMETRY#GLOBAL', SK: 'COUNTERS' } }),
      db.query({
        TableName: db.tables.main,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: { ':pk': 'V1TELEMETRY#GLOBAL', ':skPrefix': 'LOG#' },
        ScanIndexForward: false,
        Limit: 20
      }),
      db.query({
        TableName: db.tables.main,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: { ':pk': 'V1TELEMETRY#GLOBAL', ':skPrefix': 'LAMBDA#' },
        ScanIndexForward: false,
        Limit: 10
      })
    ]);

    return {
      counters: countersRes.Item || { liveRequests: 0, liveErrors: 0, totalLatencyMs: 0 },
      recentLogs: (logsRes.Items || []).map(stripKeys),
      lambdaExecutions: (lambdasRes.Items || []).map(stripKeys)
    };
  }
};
