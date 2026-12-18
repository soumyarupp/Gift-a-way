import eventRepository from '../repositories/event.repository.js';
import participantRepository from '../repositories/participant.repository.js';
import restrictionRepository from '../repositories/restriction.repository.js';
import assignmentRepository from '../repositories/assignment.repository.js';
import notificationService from './notification.service.js';
import { generateSecretSantaDraw } from '../algorithms/matching.algorithm.js';
import { computeDropoutReassignment } from '../algorithms/reassignment.algorithm.js';
import AppError from '../utils/AppError.js';

export const saveAssignmentVersion = async ({
  event,
  assignments,
  actorId,
  action,
  dropoutUserId = null,
  auditDetails = {}
}) => {
  const newDrawVersion = (event.currentDrawVersion || 0) + 1;

  return assignmentRepository.saveDrawAtomically({
    eventId: event.eventId,
    expectedEventVersion: event.version,
    newDrawVersion,
    assignments,
    actorId,
    action,
    dropoutUserId,
    expectedDropoutStatus: 'ACTIVE',
    auditDetails
  });
};

export const notifyAffectedParticipants = async ({
  event,
  assignments,
  activeParticipants,
  drawVersion,
  isReassignment = false
}) => {
  const participantMap = new Map(activeParticipants.map((p) => [p.userId, p]));

  const emailResults = await Promise.all(
    assignments.map(async ({ giverId, recipientId }) => {
      const giver = participantMap.get(giverId);
      const recipient = participantMap.get(recipientId);
      if (!giver || !recipient) return null;

      return notificationService.sendAssignmentNotification({
        event: { ...event, currentDrawVersion: drawVersion },
        giver,
        recipient,
        drawVersion,
        isReassignment
      });
    })
  );

  const organizer = participantMap.get(event.organizerId);
  if (organizer && !isReassignment) {
    await notificationService.sendDrawCompletedNotification({
      event: { ...event, currentDrawVersion: drawVersion },
      organizer
    });
  }

  return emailResults.filter(Boolean);
};

const assignmentService = {
  saveAssignmentVersion,
  notifyAffectedParticipants,

  async generateDraw(eventId, organizerId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can generate the draw', 403, 'ORGANIZER_ONLY');
    }
    if (event.status === 'DRAW_COMPLETED' || event.currentDrawVersion > 0) {
      throw new AppError(
        'Secret Santa draw has already been completed for this event',
        409,
        'DRAW_ALREADY_COMPLETED'
      );
    }
    if (!['OPEN', 'REGISTRATION_CLOSED'].includes(event.status)) {
      throw new AppError(
        `Cannot generate draw when event status is ${event.status}`,
        409,
        'INVALID_EVENT_STATUS'
      );
    }

    const [{ items: activeParticipants }, restrictions] = await Promise.all([
      participantRepository.listByEvent(eventId, { status: 'ACTIVE', limit: 200 }),
      restrictionRepository.listAllByEvent(eventId)
    ]);

    const assignments = generateSecretSantaDraw(activeParticipants, restrictions);

    const saved = await saveAssignmentVersion({
      event,
      assignments,
      actorId: organizerId,
      action: 'DRAW_GENERATED'
    });

    const notificationResults = await notifyAffectedParticipants({
      event,
      assignments,
      activeParticipants,
      drawVersion: saved.drawVersion,
      isReassignment: false
    });

    return {
      eventId,
      status: 'DRAW_COMPLETED',
      drawVersion: saved.drawVersion,
      participantCount: activeParticipants.length,
      notificationsDispatched: notificationResults.length
    };
  },

  async getDrawStatus(eventId, requestingUserId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const participant = await participantRepository.findByEventAndUser(eventId, requestingUserId);
    if (!participant && event.organizerId !== requestingUserId) {
      throw new AppError('You do not have access to this event', 403, 'FORBIDDEN_EVENT_ACCESS');
    }

    return {
      eventId,
      status: event.status,
      drawCompleted: event.currentDrawVersion > 0,
      currentDrawVersion: event.currentDrawVersion,
      drawFrozen: event.drawFrozen,
      allowReassignmentAfterDraw: event.allowReassignmentAfterDraw
    };
  },

  async getMyAssignment(eventId, giverUserId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const participant = await participantRepository.findByEventAndUser(eventId, giverUserId);
    if (!participant) {
      throw new AppError('You are not a participant in this event', 403, 'NOT_A_PARTICIPANT');
    }
    if (participant.status !== 'ACTIVE') {
      throw new AppError('Inactive participants do not have an active assignment', 403, 'PARTICIPANT_INACTIVE');
    }
    if (!event.currentDrawVersion || event.currentDrawVersion < 1) {
      throw new AppError('The Secret Santa draw has not been generated yet', 404, 'DRAW_NOT_READY');
    }

    const assignment = await assignmentRepository.getAssignmentForGiver(
      eventId,
      event.currentDrawVersion,
      giverUserId
    );
    if (!assignment) {
      throw new AppError('Assignment not found for your account in the current draw', 404, 'ASSIGNMENT_NOT_FOUND');
    }

    const recipient = await participantRepository.findByEventAndUser(eventId, assignment.recipientId);
    if (!recipient) {
      throw new AppError('Assigned recipient profile could not be found', 404, 'RECIPIENT_NOT_FOUND');
    }

    return {
      eventId,
      drawVersion: event.currentDrawVersion,
      recipient: {
        userId: recipient.userId,
        name: recipient.name,
        city: recipient.city
      }
    };
  },

  async handleParticipantDropout(eventId, dropoutUserId, actorId, { forceReassign = false } = {}) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    if (event.status !== 'DRAW_COMPLETED') {
      throw new AppError(
        `Dynamic reassignment only applies when event status is DRAW_COMPLETED (current: ${event.status})`,
        409,
        'INVALID_EVENT_STATUS'
      );
    }

    const isOrganizer = actorId === event.organizerId;
    if (event.drawFrozen && !(isOrganizer && forceReassign)) {
      throw new AppError(
        'The draw is currently frozen because gift shopping may have started. Organizer approval is required to reassign.',
        409,
        'DRAW_FROZEN'
      );
    }

    if (!event.allowReassignmentAfterDraw && !isOrganizer) {
      throw new AppError(
        'Self-dropout reassignment is disabled by event policy. Please contact the organizer.',
        403,
        'REASSIGNMENT_DISABLED'
      );
    }

    const [{ items: participants }, restrictions] = await Promise.all([
      participantRepository.listByEvent(eventId, { limit: 200 }),
      restrictionRepository.listAllByEvent(eventId)
    ]);

    const droppingParticipant = participants.find((p) => p.userId === dropoutUserId);
    if (!droppingParticipant) {
      throw new AppError('Participant not found in this event', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (droppingParticipant.status !== 'ACTIVE') {
      throw new AppError('Participant is already inactive', 409, 'PARTICIPANT_ALREADY_INACTIVE');
    }

    const { remainingActive, assignments } = computeDropoutReassignment({
      participants,
      restrictions,
      dropoutUserId
    });

    const saved = await saveAssignmentVersion({
      event,
      assignments,
      actorId,
      action: 'PARTICIPANT_DROPOUT_REASSIGNED',
      dropoutUserId,
      auditDetails: {
        dropoutUserId,
        previousDrawVersion: event.currentDrawVersion
      }
    });

    const notificationResults = await notifyAffectedParticipants({
      event,
      assignments,
      activeParticipants: remainingActive,
      drawVersion: saved.drawVersion,
      isReassignment: true
    });

    return {
      eventId,
      dropoutUserId,
      drawVersion: saved.drawVersion,
      remainingActiveCount: remainingActive.length,
      notificationsDispatched: notificationResults.length
    };
  },

  async reassignDraw(eventId, organizerId, { dropoutUserId = null, forceReassign = true } = {}) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    if (event.organizerId !== organizerId) {
      throw new AppError('Only the event organizer can trigger reassignment', 403, 'ORGANIZER_ONLY');
    }

    if (dropoutUserId) {
      return this.handleParticipantDropout(eventId, dropoutUserId, organizerId, { forceReassign });
    }

    if (event.status !== 'DRAW_COMPLETED') {
      throw new AppError(
        'Cannot reassign before an initial draw is completed',
        409,
        'DRAW_NOT_COMPLETED'
      );
    }

    if (event.drawFrozen && !forceReassign) {
      throw new AppError('Draw is frozen. Pass forceReassign=true to override.', 409, 'DRAW_FROZEN');
    }

    const [{ items: activeParticipants }, restrictions] = await Promise.all([
      participantRepository.listByEvent(eventId, { status: 'ACTIVE', limit: 200 }),
      restrictionRepository.listAllByEvent(eventId)
    ]);

    const assignments = generateSecretSantaDraw(activeParticipants, restrictions);

    const saved = await saveAssignmentVersion({
      event,
      assignments,
      actorId: organizerId,
      action: 'ORGANIZER_REASSIGNED_DRAW',
      auditDetails: {
        previousDrawVersion: event.currentDrawVersion
      }
    });

    const notificationResults = await notifyAffectedParticipants({
      event,
      assignments,
      activeParticipants,
      drawVersion: saved.drawVersion,
      isReassignment: true
    });

    return {
      eventId,
      drawVersion: saved.drawVersion,
      participantCount: activeParticipants.length,
      notificationsDispatched: notificationResults.length
    };
  }
};

export default assignmentService;
