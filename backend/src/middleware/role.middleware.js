import eventRepository from '../repositories/event.repository.js';
import participantRepository from '../repositories/participant.repository.js';
import AppError from '../utils/AppError.js';

/**
 * Ensures the authenticated user is the ORGANIZER of :eventId.
 */
export const requireOrganizer = async (req, res, next) => {
  try {
    const { eventId } = req.params;
    const event = await eventRepository.findById(eventId);
    if (!event) {
      return next(new AppError('Event not found', 404, 'EVENT_NOT_FOUND'));
    }

    if (event.organizerId !== req.user.userId) {
      return next(
        new AppError('Forbidden: only the event organizer can perform this action', 403, 'ORGANIZER_ONLY')
      );
    }

    req.event = event;
    req.userRole = 'ORGANIZER';
    return next();
  } catch (error) {
    return next(error);
  }
};

/**
 * Ensures the authenticated user is a registered PARTICIPANT (or organizer) of :eventId.
 */
export const requireParticipant = ({ activeOnly = false } = {}) => {
  return async (req, res, next) => {
    try {
      const { eventId } = req.params;
      const event = await eventRepository.findById(eventId);
      if (!event) {
        return next(new AppError('Event not found', 404, 'EVENT_NOT_FOUND'));
      }

      const participant = await participantRepository.findByEventAndUser(eventId, req.user.userId);
      if (!participant) {
        return next(new AppError('Forbidden: you are not a participant of this event', 403, 'NOT_A_PARTICIPANT'));
      }

      if (activeOnly && participant.status !== 'ACTIVE') {
        return next(new AppError('Forbidden: your participant status is inactive', 403, 'PARTICIPANT_INACTIVE'));
      }

      req.event = event;
      req.participant = participant;
      req.userRole = participant.role;
      return next();
    } catch (error) {
      return next(error);
    }
  };
};
