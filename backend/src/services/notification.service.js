import { SendEmailCommand } from '@aws-sdk/client-ses';
import env from '../config/env.js';
import { createSesClient } from '../config/aws.js';
import auditRepository from '../repositories/audit.repository.js';
import logger from '../utils/logger.js';

let sesClient = null;
const getSesClient = () => {
  if (!sesClient) {
    sesClient = createSesClient();
  }
  return sesClient;
};

/**
 * In-memory email outbox used in EMAIL_MODE=local for development and automated tests.
 */
const localOutbox = [];

const dispatchEmail = async ({ to, subject, textBody, htmlBody }) => {
  if (env.emailMode === 'local') {
    const emailEntry = {
      id: `LOCAL_EMAIL_${localOutbox.length + 1}`,
      from: env.sesFromEmail,
      to,
      subject,
      textBody,
      htmlBody,
      sentAt: new Date().toISOString()
    };
    localOutbox.push(emailEntry);
    return { MessageId: emailEntry.id };
  }

  const command = new SendEmailCommand({
    Source: env.sesFromEmail,
    ReplyToAddresses: [env.sesReplyToEmail],
    Destination: {
      ToAddresses: [to]
    },
    Message: {
      Subject: {
        Data: subject,
        Charset: 'UTF-8'
      },
      Body: {
        Text: {
          Data: textBody,
          Charset: 'UTF-8'
        },
        Html: {
          Data: htmlBody,
          Charset: 'UTF-8'
        }
      }
    }
  });

  return getSesClient().send(command);
};

/**
 * Sends a single notification with bounded retries and persists status in DynamoDB.
 * Never throws to callers so email delivery errors cannot roll back completed draws.
 */
const sendTrackedNotification = async ({
  eventId,
  recipientUserId,
  recipientEmail,
  type,
  drawVersion = null,
  subject,
  textBody,
  htmlBody,
  maxAttempts = 2
}) => {
  const record = await auditRepository.createNotificationRecord({
    eventId,
    recipientUserId,
    recipientEmail,
    type,
    drawVersion
  });

  let attempts = 0;
  let lastError = null;

  while (attempts < maxAttempts) {
    attempts += 1;
    try {
      const sendResult = await dispatchEmail({ to: recipientEmail, subject, textBody, htmlBody });
      const messageId = sendResult?.MessageId || record.notificationId;
      await auditRepository.updateNotificationStatus(record, {
        status: 'SENT',
        attempts,
        lastError: null
      });
      return { notificationId: record.notificationId, messageId, status: 'SENT', attempts };
    } catch (error) {
      lastError = error.message || 'SES delivery failure';
      logger.warn('Email notification delivery attempt failed', {
        eventId,
        notificationId: record.notificationId,
        type,
        attempts,
        error: lastError
      });
    }
  }

  await auditRepository.updateNotificationStatus(record, {
    status: 'FAILED',
    attempts,
    lastError
  });

  return { notificationId: record.notificationId, messageId: null, status: 'FAILED', attempts, lastError };
};

const notificationService = {
  localOutbox,

  clearLocalOutbox() {
    localOutbox.length = 0;
  },

  async sendCustomNotification({
    eventId,
    recipientUserId = 'RECIPIENT',
    recipientEmail,
    type,
    subject,
    message
  }) {
    const safeHtml = String(message)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br/>');

    return sendTrackedNotification({
      eventId,
      recipientUserId,
      recipientEmail,
      type,
      subject,
      textBody: String(message),
      htmlBody: `<p>${safeHtml}</p>`
    });
  },

  async sendEventInvitation({ event, recipientEmail, inviteeUserId = 'INVITEE' }) {
    const inviteUrl = `${env.frontendUrl}/join?code=${event.inviteCode}`;
    const subject = `You're invited to Secret Santa: ${event.eventName}!`;
    const textBody = `Hi! You have been invited to join the Secret Santa event "${event.eventName}".\nBudget: ${event.budgetMin} - ${event.budgetMax}\nExchange Date: ${event.exchangeDate}\nJoin Deadline: ${event.joinDeadline}\nInvite Code: ${event.inviteCode}\nJoin here: ${inviteUrl}`;
    const htmlBody = `<p>You have been invited to join <strong>${event.eventName}</strong> on Gift-a-way!</p><p><strong>Budget:</strong> ${event.budgetMin} - ${event.budgetMax}<br/><strong>Exchange Date:</strong> ${event.exchangeDate}<br/><strong>Join Deadline:</strong> ${event.joinDeadline}<br/><strong>Invite Code:</strong> <code>${event.inviteCode}</code></p><p><a href="${inviteUrl}">Join Event</a></p>`;

    return sendTrackedNotification({
      eventId: event.eventId,
      recipientUserId: inviteeUserId,
      recipientEmail,
      type: 'EVENT_INVITATION',
      subject,
      textBody,
      htmlBody
    });
  },

  async sendRegistrationConfirmation({ event, participant }) {
    const subject = `Confirmed: You joined ${event.eventName} on Gift-a-way`;
    const textBody = `Hi ${participant.name},\n\nYou are registered for "${event.eventName}".\nGift Budget: ${event.budgetMin} - ${event.budgetMax}\nExchange Date: ${event.exchangeDate}\n\nBe sure to add your wishlist and any pairing restrictions before the draw!`;
    const htmlBody = `<p>Hi ${participant.name},</p><p>You are registered for <strong>${event.eventName}</strong>.</p><p>Budget: ${event.budgetMin} - ${event.budgetMax}<br/>Exchange Date: ${event.exchangeDate}</p>`;

    return sendTrackedNotification({
      eventId: event.eventId,
      recipientUserId: participant.userId,
      recipientEmail: participant.email,
      type: 'REGISTRATION_CONFIRMATION',
      subject,
      textBody,
      htmlBody
    });
  },

  async sendDrawCompletedNotification({ event, organizer }) {
    const subject = `Draw completed for ${event.eventName}`;
    const textBody = `Hi ${organizer.name},\n\nThe Secret Santa draw (version ${event.currentDrawVersion}) for "${event.eventName}" has completed successfully. Individual assignment emails are being delivered privately to each participant.`;
    const htmlBody = `<p>Hi ${organizer.name},</p><p>The Secret Santa draw (version ${event.currentDrawVersion}) for <strong>${event.eventName}</strong> has completed successfully.</p>`;

    return sendTrackedNotification({
      eventId: event.eventId,
      recipientUserId: organizer.userId,
      recipientEmail: organizer.email,
      type: 'DRAW_COMPLETED',
      drawVersion: event.currentDrawVersion,
      subject,
      textBody,
      htmlBody
    });
  },

  async sendAssignmentNotification({ event, giver, recipient, drawVersion, isReassignment = false }) {
    const type = isReassignment ? 'ASSIGNMENT_CHANGED' : 'SECRET_SANTA_ASSIGNMENT';
    const subject = isReassignment
      ? `Updated Secret Santa Assignment for ${event.eventName}`
      : `Your Secret Santa Assignment for ${event.eventName}!`;

    const intro = isReassignment
      ? `Due to a participant change in "${event.eventName}", a new Secret Santa draw (v${drawVersion}) was generated.`
      : `The Secret Santa draw for "${event.eventName}" is complete!`;

    const textBody = `Hi ${giver.name},\n\n${intro}\n\nYou are the Secret Santa for:\nName: ${recipient.name}\nCity: ${recipient.city || 'Not specified'}\n\nGift Budget: ${event.budgetMin} - ${event.budgetMax}\nExchange Date: ${event.exchangeDate}\n\nLog in to Gift-a-way to view ${recipient.name}'s private wishlist. Keep it secret!`;
    const htmlBody = `<p>Hi ${giver.name},</p><p>${intro}</p><p><strong>Your Secret Santa recipient:</strong> ${recipient.name} (${recipient.city || 'Not specified'})</p><p>Budget: ${event.budgetMin} - ${event.budgetMax} | Exchange Date: ${event.exchangeDate}</p>`;

    return sendTrackedNotification({
      eventId: event.eventId,
      recipientUserId: giver.userId,
      recipientEmail: giver.email,
      type,
      drawVersion,
      subject,
      textBody,
      htmlBody
    });
  },

  async sendEventReminder({ event, participant }) {
    const subject = `Reminder: ${event.eventName} gift exchange is on ${event.exchangeDate}`;
    const textBody = `Hi ${participant.name},\n\nFriendly reminder that the "${event.eventName}" gift exchange takes place on ${event.exchangeDate}. Check your recipient's wishlist on Gift-a-way!`;
    const htmlBody = `<p>Hi ${participant.name},</p><p>Friendly reminder that <strong>${event.eventName}</strong> takes place on ${event.exchangeDate}.</p>`;

    return sendTrackedNotification({
      eventId: event.eventId,
      recipientUserId: participant.userId,
      recipientEmail: participant.email,
      type: 'EVENT_REMINDER',
      subject,
      textBody,
      htmlBody
    });
  },

  async sendEventCancellationNotification({ event, participant }) {
    const subject = `Cancelled: ${event.eventName}`;
    const textBody = `Hi ${participant.name},\n\nThe organizer has cancelled the Secret Santa event "${event.eventName}".`;
    const htmlBody = `<p>Hi ${participant.name},</p><p>The organizer has cancelled the Secret Santa event <strong>${event.eventName}</strong>.</p>`;

    return sendTrackedNotification({
      eventId: event.eventId,
      recipientUserId: participant.userId,
      recipientEmail: participant.email,
      type: 'EVENT_CANCELLED',
      subject,
      textBody,
      htmlBody
    });
  }
};

export default notificationService;
