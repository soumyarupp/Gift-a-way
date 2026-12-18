import AppError from '../utils/AppError.js';
import { generateSecretSantaDraw } from './matching.algorithm.js';
import { validateMatching } from './matching.validator.js';

/**
 * Filters the participant list to only ACTIVE participants eligible for Secret Santa matching.
 */
export const getActiveParticipants = (participants, excludeUserIds = []) => {
  const excluded = new Set(excludeUserIds);
  return participants.filter((p) => p.status === 'ACTIVE' && !excluded.has(p.userId));
};

/**
 * Generates a fresh valid Secret Santa matching for the remaining active participants.
 */
export const generateNewMatching = (activeParticipants, restrictions = [], options = {}) => {
  if (activeParticipants.length < 2) {
    throw new AppError(
      'Cannot reassign Secret Santa: fewer than 2 active participants remain. Organizer must resolve or cancel the event.',
      422,
      'INSUFFICIENT_PARTICIPANTS_FOR_REASSIGNMENT'
    );
  }

  return generateSecretSantaDraw(activeParticipants, restrictions, options);
};

/**
 * Validates that the reassignment excludes all inactive/dropped-out users
 * and preserves all matching and restriction invariants.
 */
export const validateReassignment = (assignments, activeParticipants, restrictions = [], inactiveParticipantIds = []) => {
  return validateMatching(assignments, activeParticipants, restrictions, inactiveParticipantIds);
};

/**
 * Pure computation for dynamic dropout reassignment:
 * Given current participants, restrictions, and a dropping-out userId,
 * removes the dropped-out participant, recomputes a valid bipartite matching,
 * and validates that no inactive user is assigned.
 */
export const computeDropoutReassignment = ({ participants, restrictions = [], dropoutUserId, options = {} }) => {
  const inactiveIds = participants
    .filter((p) => p.status !== 'ACTIVE' || p.userId === dropoutUserId)
    .map((p) => p.userId);

  const remainingActive = getActiveParticipants(participants, [dropoutUserId]);
  const newAssignments = generateNewMatching(remainingActive, restrictions, options);

  validateReassignment(newAssignments, remainingActive, restrictions, inactiveIds);

  return {
    remainingActive,
    inactiveIds,
    assignments: newAssignments
  };
};
