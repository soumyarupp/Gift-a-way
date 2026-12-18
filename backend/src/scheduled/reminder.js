import crypto from 'crypto';
import db from '../config/dynamodb.js';
import logger from '../utils/logger.js';
import notificationService from '../services/notification.service.js';
import { v1Repository } from '../v1/v1.repository.js';

const REMINDER_ELIGIBLE_STATUSES = new Set(['Registration Open', 'Matching Complete', 'Active']);

function daysBetweenIsoDates(fromDateStr, toDateStr) {
  const fromTs = Date.parse(fromDateStr.slice(0, 10));
  const toTs = Date.parse(toDateStr.slice(0, 10));
  if (Number.isNaN(fromTs) || Number.isNaN(toTs)) return null;
  return Math.round((toTs - fromTs) / (24 * 60 * 60 * 1000));
}

async function claimReminderRun(eventId, dateKey, kind) {
  try {
    await db.put({
      TableName: db.tables.main,
      Item: {
        PK: `V1REMINDER#${eventId}#${dateKey}#${kind}`,
        SK: 'METADATA',
        entityType: 'V1_REMINDER_LOCK',
        eventId,
        dateKey,
        kind,
        createdAt: new Date().toISOString()
      },
      ConditionExpression: 'attribute_not_exists(PK)'
    });
    return true;
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') {
      return false;
    }
    throw err;
  }
}

/**
 * Scheduled Amazon EventBridge handler for automated Gift-a-way reminders.
 * Runs daily and dispatches idempotent reminders for events whose registration
 * deadline or exchange date is within the next 2 days.
 */
export async function runScheduledReminders(nowDate = new Date()) {
  const todayStr = nowDate.toISOString().slice(0, 10);
  const events = await v1Repository.listAllEvents();
  let remindersSent = 0;
  let eventsProcessed = 0;

  for (const evt of events) {
    if (!REMINDER_ELIGIBLE_STATUSES.has(evt.status)) continue;

    const daysToDeadline = evt.registrationDeadline
      ? daysBetweenIsoDates(todayStr, evt.registrationDeadline)
      : null;
    const daysToExchange = evt.eventDate ? daysBetweenIsoDates(todayStr, evt.eventDate) : null;

    const shouldRemindDeadline = daysToDeadline !== null && daysToDeadline >= 0 && daysToDeadline <= 2;
    const shouldRemindExchange = daysToExchange !== null && daysToExchange >= 0 && daysToExchange <= 2;
    if (!shouldRemindDeadline && !shouldRemindExchange) continue;

    const kind = shouldRemindExchange ? 'EXCHANGE' : 'DEADLINE';
    const claimed = await claimReminderRun(evt.id, todayStr, kind);
    if (!claimed) continue;

    eventsProcessed += 1;
    const participants = await v1Repository.listParticipants(evt.id);
    const active = participants.filter((p) => p.registrationStatus !== 'Withdrawn');

    for (const p of active) {
      const sendResult = await notificationService.sendEventReminder({
        event: {
          eventId: evt.id,
          eventName: evt.name,
          exchangeDate: evt.eventDate
        },
        participant: {
          userId: p.userId || p.id,
          name: p.name,
          email: p.email
        }
      });

      await v1Repository.addNotification(
        {
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          eventId: evt.id,
          eventName: evt.name,
          type: 'Event Reminder',
          recipientEmail: p.email,
          recipientName: p.name,
          subject: `Reminder: ${evt.name} gift exchange is on ${evt.eventDate}`,
          message:
            kind === 'EXCHANGE'
              ? `Your Secret Santa exchange "${evt.name}" takes place on ${evt.eventDate}.`
              : `Registration deadline for "${evt.name}" is ${evt.registrationDeadline}. Update your wishlist soon!`,
          status: sendResult.status === 'SENT' ? 'Delivered' : 'Failed',
          sesMessageId: sendResult.messageId || sendResult.notificationId,
          sentAt: new Date().toISOString(),
          read: false
        },
        evt.organizerId
      );

      if (sendResult.status === 'SENT') {
        remindersSent += 1;
      }
    }
  }

  logger.info('EventBridge scheduled reminder run completed', {
    date: todayStr,
    eventsProcessed,
    remindersSent
  });

  return { date: todayStr, eventsProcessed, remindersSent };
}

export const handler = async (_event, context) => {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }
  return runScheduledReminders();
};
