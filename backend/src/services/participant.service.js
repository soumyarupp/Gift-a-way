import eventRepository from '../repositories/event.repository.js';
import participantRepository from '../repositories/participant.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import userService from './user.service.js';
import notificationService from './notification.service.js';
import assignmentService from './assignment.service.js';
import AppError from '../utils/AppError.js';

const sanitizeParticipant = (participant, includeEmail = false) => {
  const base = {
    eventId: participant.eventId,
    userId: participant.userId,
    name: participant.name,
    city: participant.city,
    role: participant.role,
    status: participant.status,
    joinedAt: participant.joinedAt
  };
  if (includeEmail) {
    base.email = participant.email;
  }
  return base;
};

const participantService = {
  async joinEvent(eventId, userId, { inviteCode = null, userClaims = {} } = {}) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    if (inviteCode && inviteCode.toUpperCase() !== event.inviteCode) {
      throw new AppError('Invalid invitation code for this event', 403, 'INVALID_INVITE_CODE');
    }

    if (event.status !== 'OPEN') {
      throw new AppError(
        `Event registration is closed (current status: ${event.status})`,
        409,
        'REGISTRATION_CLOSED'
      );
    }

    if (event.joinDeadline) {
      const deadlineTs = Date.parse(event.joinDeadline);
      const effectiveDeadline =
        /^\d{4}-\d{2}-\d{2}$/.test(event.joinDeadline)
          ? deadlineTs + 24 * 60 * 60 * 1000 - 1
          : deadlineTs;
      if (!Number.isNaN(effectiveDeadline) && Date.now() > effectiveDeadline) {
        throw new AppError('The join deadline for this event has passed', 409, 'JOIN_DEADLINE_PASSED');
      }
    }

    const userProfile = await userService.getProfile(userId, userClaims);
    const participant = await participantRepository.addParticipant(eventId, userProfile, 'PARTICIPANT');

    await auditRepository.logEventAction({
      eventId,
      actorId: userId,
      action: 'PARTICIPANT_JOINED',
      details: { participantUserId: userId }
    });

    await notificationService.sendRegistrationConfirmation({ event, participant });

    return participant;
  },

  async joinEventByCode(inviteCode, userId, userClaims = {}) {
    const event = await eventRepository.findByInviteCode(inviteCode);
    if (!event) {
      throw new AppError('Invalid invitation code', 404, 'INVALID_INVITE_CODE');
    }
    return this.joinEvent(event.eventId, userId, { inviteCode, userClaims });
  },

  async getEventParticipants(eventId, requestingUserId, { status = null, limit = 50, cursor = null } = {}) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const requester = await participantRepository.findByEventAndUser(eventId, requestingUserId);
    if (!requester && event.organizerId !== requestingUserId) {
      throw new AppError('You do not have access to this event', 403, 'FORBIDDEN_EVENT_ACCESS');
    }

    const isOrganizer = event.organizerId === requestingUserId;
    const result = await participantRepository.listByEvent(eventId, { status, limit, cursor });

    return {
      items: result.items.map((p) => sanitizeParticipant(p, isOrganizer || p.userId === requestingUserId)),
      nextCursor: result.nextCursor
    };
  },

  async getMyParticipantRecord(eventId, userId) {
    const participant = await participantRepository.findByEventAndUser(eventId, userId);
    if (!participant) {
      throw new AppError('You are not a participant in this event', 404, 'PARTICIPANT_NOT_FOUND');
    }
    return participant;
  },

  async updateMyParticipantDetails(eventId, userId, updates) {
    const participant = await participantRepository.findByEventAndUser(eventId, userId);
    if (!participant) {
      throw new AppError('You are not a participant in this event', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (participant.status !== 'ACTIVE') {
      throw new AppError('Inactive participants cannot update event profile details', 409, 'PARTICIPANT_INACTIVE');
    }

    const updated = await participantRepository.updateDetails(eventId, userId, updates);
    await auditRepository.logEventAction({
      eventId,
      actorId: userId,
      action: 'PARTICIPANT_UPDATED',
      details: { updatedFields: Object.keys(updates) }
    });
    return updated;
  },

  async leaveEvent(eventId, userId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const participant = await participantRepository.findByEventAndUser(eventId, userId);
    if (!participant) {
      throw new AppError('You are not a participant in this event', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (participant.status !== 'ACTIVE') {
      throw new AppError('You are no longer an active participant in this event', 409, 'ALREADY_INACTIVE');
    }

    if (['CANCELLED', 'COMPLETED'].includes(event.status)) {
      throw new AppError(`Cannot leave an event with status ${event.status}`, 409, 'INVALID_EVENT_STATUS');
    }

    if (event.status === 'DRAW_COMPLETED') {
      const reassignmentResult = await assignmentService.handleParticipantDropout(eventId, userId, userId);
      return {
        status: 'INACTIVE',
        reassigned: true,
        ...reassignmentResult
      };
    }

    const updated = await participantRepository.updateStatus(eventId, userId, 'LEFT', 'ACTIVE');
    await auditRepository.logEventAction({
      eventId,
      actorId: userId,
      action: 'PARTICIPANT_LEFT',
      details: { participantUserId: userId }
    });

    return {
      status: updated.status,
      reassigned: false,
      participant: updated
    };
  },

  async markParticipantInactive(eventId, organizerId, targetUserId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can mark participants inactive', 403, 'ORGANIZER_ONLY');
    }

    const participant = await participantRepository.findByEventAndUser(eventId, targetUserId);
    if (!participant) {
      throw new AppError('Participant not found', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (participant.status !== 'ACTIVE') {
      throw new AppError('Participant is already inactive', 409, 'ALREADY_INACTIVE');
    }

    if (event.status === 'DRAW_COMPLETED') {
      return assignmentService.handleParticipantDropout(eventId, targetUserId, organizerId, {
        forceReassign: true
      });
    }

    const updated = await participantRepository.updateStatus(eventId, targetUserId, 'INACTIVE', 'ACTIVE');
    await auditRepository.logEventAction({
      eventId,
      actorId: organizerId,
      action: 'PARTICIPANT_MARKED_INACTIVE',
      details: { targetUserId }
    });
    return updated;
  }
};

export default participantService;
