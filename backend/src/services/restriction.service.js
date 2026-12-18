import eventRepository from '../repositories/event.repository.js';
import participantRepository from '../repositories/participant.repository.js';
import restrictionRepository from '../repositories/restriction.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import AppError from '../utils/AppError.js';

const restrictionService = {
  async addRestriction(eventId, userId, cannotDrawUserId) {
    if (userId === cannotDrawUserId) {
      throw new AppError('You cannot add a restriction against yourself', 400, 'SELF_RESTRICTION_NOT_ALLOWED');
    }

    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    if (!['OPEN', 'REGISTRATION_CLOSED'].includes(event.status)) {
      throw new AppError(
        `Restrictions cannot be modified when event status is ${event.status}`,
        409,
        'RESTRICTIONS_LOCKED'
      );
    }

    const [giver, target] = await Promise.all([
      participantRepository.findByEventAndUser(eventId, userId),
      participantRepository.findByEventAndUser(eventId, cannotDrawUserId)
    ]);

    if (!giver || giver.status !== 'ACTIVE') {
      throw new AppError('You must be an active participant to add restrictions', 403, 'NOT_ACTIVE_PARTICIPANT');
    }

    if (!target || target.status !== 'ACTIVE') {
      throw new AppError(
        'Cannot add restriction: target user is not an active participant in this event',
        400,
        'TARGET_NOT_ACTIVE_PARTICIPANT'
      );
    }

    const restriction = await restrictionRepository.create({
      eventId,
      userId,
      cannotDrawUserId
    });

    await auditRepository.logEventAction({
      eventId,
      actorId: userId,
      action: 'RESTRICTION_ADDED',
      details: { restrictionId: restriction.restrictionId }
    });

    return restriction;
  },

  async getMyRestrictions(eventId, userId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const participant = await participantRepository.findByEventAndUser(eventId, userId);
    if (!participant) {
      throw new AppError('You are not a participant in this event', 403, 'NOT_A_PARTICIPANT');
    }

    return restrictionRepository.listByEventAndUser(eventId, userId);
  },

  async removeRestriction(eventId, userId, restrictionId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    if (!['OPEN', 'REGISTRATION_CLOSED'].includes(event.status)) {
      throw new AppError(
        `Restrictions cannot be removed when event status is ${event.status}`,
        409,
        'RESTRICTIONS_LOCKED'
      );
    }

    const restriction = await restrictionRepository.findById(restrictionId, eventId);
    if (!restriction) {
      throw new AppError('Restriction not found', 404, 'RESTRICTION_NOT_FOUND');
    }

    if (restriction.userId !== userId) {
      throw new AppError('You can only delete your own restrictions', 403, 'FORBIDDEN_RESTRICTION_DELETE');
    }

    await restrictionRepository.delete(eventId, userId, restriction.cannotDrawUserId);

    await auditRepository.logEventAction({
      eventId,
      actorId: userId,
      action: 'RESTRICTION_REMOVED',
      details: { restrictionId }
    });

    return { deleted: true, restrictionId };
  }
};

export default restrictionService;
