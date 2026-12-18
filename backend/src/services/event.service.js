import crypto from 'crypto';
import env from '../config/env.js';
import eventRepository from '../repositories/event.repository.js';
import participantRepository from '../repositories/participant.repository.js';
import restrictionRepository from '../repositories/restriction.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import userService from './user.service.js';
import notificationService from './notification.service.js';
import AppError from '../utils/AppError.js';

const generateInviteCode = () => {
  return `GIFT${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};

const validateDatesAndBudget = ({ budgetMin, budgetMax, joinDeadline, exchangeDate }) => {
  if (budgetMin !== undefined && budgetMax !== undefined && budgetMin > budgetMax) {
    throw new AppError('budgetMin cannot be greater than budgetMax', 400, 'INVALID_BUDGET_RANGE');
  }

  if (joinDeadline && exchangeDate) {
    const joinTs = Date.parse(joinDeadline);
    const exchangeTs = Date.parse(exchangeDate);
    if (Number.isNaN(joinTs) || Number.isNaN(exchangeTs)) {
      throw new AppError('Invalid date format for joinDeadline or exchangeDate', 400, 'INVALID_DATE');
    }
    if (joinTs > exchangeTs) {
      throw new AppError('joinDeadline cannot be after exchangeDate', 400, 'INVALID_DEADLINE');
    }
  }
};

const buildInviteData = (event) => ({
  inviteCode: event.inviteCode,
  inviteUrl: `${env.frontendUrl}/join/${event.inviteCode}`
});

const eventService = {
  async createEvent(organizerId, payload, userClaims = {}) {
    validateDatesAndBudget(payload);

    const organizerProfile = await userService.getProfile(organizerId, userClaims);
    const eventId = `EVENT_${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    const inviteCode = generateInviteCode();

    const event = await eventRepository.createWithOrganizer(
      {
        ...payload,
        eventId,
        organizerId,
        inviteCode
      },
      organizerProfile
    );

    return {
      ...event,
      invitation: buildInviteData(event)
    };
  },

  async getEventDetails(eventId, requestingUserId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const participant = await participantRepository.findByEventAndUser(eventId, requestingUserId);
    if (!participant && event.organizerId !== requestingUserId) {
      throw new AppError('You do not have access to this event', 403, 'FORBIDDEN_EVENT_ACCESS');
    }

    return {
      ...event,
      ...(event.organizerId === requestingUserId ? { invitation: buildInviteData(event) } : {})
    };
  },

  async updateEvent(eventId, organizerId, updates) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can update event settings', 403, 'ORGANIZER_ONLY');
    }
    if (['CANCELLED', 'COMPLETED'].includes(event.status)) {
      throw new AppError(`Cannot modify an event with status ${event.status}`, 409, 'EVENT_NOT_EDITABLE');
    }

    const mergedBudgetMin = updates.budgetMin !== undefined ? updates.budgetMin : event.budgetMin;
    const mergedBudgetMax = updates.budgetMax !== undefined ? updates.budgetMax : event.budgetMax;
    const mergedJoinDeadline = updates.joinDeadline !== undefined ? updates.joinDeadline : event.joinDeadline;
    const mergedExchangeDate = updates.exchangeDate !== undefined ? updates.exchangeDate : event.exchangeDate;

    validateDatesAndBudget({
      budgetMin: mergedBudgetMin,
      budgetMax: mergedBudgetMax,
      joinDeadline: mergedJoinDeadline,
      exchangeDate: mergedExchangeDate
    });

    const updated = await eventRepository.update(eventId, updates, event.version);

    await auditRepository.logEventAction({
      eventId,
      actorId: organizerId,
      action: 'EVENT_UPDATED',
      details: { updatedFields: Object.keys(updates) }
    });

    return updated;
  },

  async cancelEvent(eventId, organizerId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can cancel the event', 403, 'ORGANIZER_ONLY');
    }
    if (event.status === 'CANCELLED') {
      throw new AppError('Event is already cancelled', 409, 'EVENT_ALREADY_CANCELLED');
    }

    const updated = await eventRepository.update(eventId, { status: 'CANCELLED' }, event.version);

    await auditRepository.logEventAction({
      eventId,
      actorId: organizerId,
      action: 'EVENT_CANCELLED'
    });

    const { items: participants } = await participantRepository.listByEvent(eventId, { status: 'ACTIVE', limit: 200 });
    await Promise.all(
      participants.map((participant) =>
        notificationService.sendEventCancellationNotification({ event: updated, participant })
      )
    );

    return updated;
  },

  async closeRegistration(eventId, organizerId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can close registration', 403, 'ORGANIZER_ONLY');
    }
    if (event.status !== 'OPEN') {
      throw new AppError(
        `Registration can only be closed when event status is OPEN (current: ${event.status})`,
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const updated = await eventRepository.update(eventId, { status: 'REGISTRATION_CLOSED' }, event.version);

    await auditRepository.logEventAction({
      eventId,
      actorId: organizerId,
      action: 'REGISTRATION_CLOSED'
    });

    return updated;
  },

  async completeEvent(eventId, organizerId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can complete the event', 403, 'ORGANIZER_ONLY');
    }
    if (event.status !== 'DRAW_COMPLETED') {
      throw new AppError(
        'Event can only be completed after the draw is completed',
        409,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const updated = await eventRepository.update(eventId, { status: 'COMPLETED' }, event.version);

    await auditRepository.logEventAction({
      eventId,
      actorId: organizerId,
      action: 'EVENT_COMPLETED'
    });

    return updated;
  },

  async sendEventInvitations(eventId, organizerId, emails) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can send invitations', 403, 'ORGANIZER_ONLY');
    }
    if (event.status !== 'OPEN') {
      throw new AppError('Invitations can only be sent while event is OPEN', 409, 'EVENT_NOT_OPEN');
    }

    const results = await Promise.all(
      emails.map((recipientEmail) =>
        notificationService.sendEventInvitation({ event, recipientEmail })
      )
    );
    return { inviteCode: event.inviteCode, results };
  },

  async sendEventReminders(eventId, organizerId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can send reminders', 403, 'ORGANIZER_ONLY');
    }
    if (['CANCELLED', 'COMPLETED'].includes(event.status)) {
      throw new AppError('Cannot send reminders for cancelled or completed events', 409, 'INVALID_EVENT_STATUS');
    }

    const { items: participants } = await participantRepository.listByEvent(eventId, { status: 'ACTIVE', limit: 200 });
    const results = await Promise.all(
      participants.map((participant) =>
        notificationService.sendEventReminder({ event, participant })
      )
    );
    return { sentTo: participants.length, results };
  },

  async listUserEvents(userId, { limit = 20, cursor = null } = {}) {
    const memberships = await participantRepository.listEventsForUser(userId, { limit, cursor });
    const events = await Promise.all(
      memberships.items.map(async (membership) => {
        const event = await eventRepository.findById(membership.eventId);
        if (!event) return null;
        return {
          ...event,
          myRole: membership.role,
          myStatus: membership.status
        };
      })
    );

    return {
      items: events.filter(Boolean),
      nextCursor: memberships.nextCursor
    };
  },

  async getEventByInviteCode(inviteCode) {
    const event = await eventRepository.findByInviteCode(inviteCode);
    if (!event) {
      throw new AppError('Invalid invitation code', 404, 'INVALID_INVITE_CODE');
    }
    return event;
  },

  async getOrganizerDashboard(eventId, organizerId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can view the organizer dashboard', 403, 'ORGANIZER_ONLY');
    }

    const [{ items: participants }, restrictions, notifications, auditLogs] = await Promise.all([
      participantRepository.listByEvent(eventId, { limit: 200 }),
      restrictionRepository.listAllByEvent(eventId),
      auditRepository.listNotifications(eventId, { limit: 50 }),
      auditRepository.listAuditLogs(eventId, { limit: 20 })
    ]);

    const counts = participants.reduce(
      (acc, p) => {
        acc.total += 1;
        if (p.status === 'ACTIVE') acc.active += 1;
        else if (p.status === 'INACTIVE') acc.inactive += 1;
        else if (p.status === 'LEFT') acc.left += 1;
        return acc;
      },
      { total: 0, active: 0, inactive: 0, left: 0 }
    );

    const notificationSummary = notifications.reduce(
      (acc, n) => {
        if (n.status === 'SENT') acc.sent += 1;
        else if (n.status === 'FAILED') acc.failed += 1;
        else acc.pending += 1;
        return acc;
      },
      { sent: 0, failed: 0, pending: 0 }
    );

    return {
      event: {
        ...event,
        invitation: buildInviteData(event)
      },
      participantSummary: counts,
      restrictionCount: restrictions.length,
      drawSummary: {
        status: event.status,
        drawCompleted: event.currentDrawVersion > 0,
        currentDrawVersion: event.currentDrawVersion,
        drawFrozen: event.drawFrozen,
        allowReassignmentAfterDraw: event.allowReassignmentAfterDraw
      },
      notificationSummary,
      recentAuditLogs: auditLogs.items
    };
  },

  async getAuditLogs(eventId, organizerId, { limit = 50, cursor = null } = {}) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can view audit logs', 403, 'ORGANIZER_ONLY');
    }
    return auditRepository.listAuditLogs(eventId, { limit, cursor });
  }
};

export default eventService;
