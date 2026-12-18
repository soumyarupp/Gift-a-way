import AppError from '../utils/AppError.js';

/**
 * Validates that a generated Secret Santa matching satisfies all mathematical constraints:
 * 1. Every active participant gives exactly one gift.
 * 2. Every active participant receives exactly one gift (no duplicate recipients).
 * 3. No participant is assigned to themselves.
 * 4. No directed restriction (giver -> cannotDrawUserId) is violated.
 * 5. No inactive/dropped-out participant appears as a giver or recipient.
 */
export const validateMatching = (assignments, activeParticipants, restrictions = [], inactiveParticipantIds = []) => {
  if (!Array.isArray(assignments) || !Array.isArray(activeParticipants)) {
    throw new AppError('Invalid input provided for matching validation', 400, 'INVALID_MATCHING_INPUT');
  }

  const activeIds = new Set(activeParticipants.map((p) => p.userId));
  const inactiveSet = new Set(inactiveParticipantIds);

  if (activeIds.size < 2) {
    throw new AppError(
      'At least 2 active participants are required to validate a Secret Santa matching',
      422,
      'INSUFFICIENT_PARTICIPANTS'
    );
  }

  if (assignments.length !== activeIds.size) {
    throw new AppError(
      `Incomplete matching: expected ${activeIds.size} assignments, got ${assignments.length}`,
      500,
      'INCOMPLETE_MATCHING'
    );
  }

  const restrictedPairs = new Set(
    restrictions.map((r) => `${r.userId}->${r.cannotDrawUserId}`)
  );

  const giversSeen = new Set();
  const recipientsSeen = new Set();

  for (const pair of assignments) {
    const { giverId, recipientId } = pair;

    if (!activeIds.has(giverId) || inactiveSet.has(giverId)) {
      throw new AppError(`Invalid or inactive giver in matching: ${giverId}`, 500, 'INVALID_GIVER');
    }

    if (!activeIds.has(recipientId) || inactiveSet.has(recipientId)) {
      throw new AppError(`Invalid or inactive recipient in matching: ${recipientId}`, 500, 'INVALID_RECIPIENT');
    }

    if (giverId === recipientId) {
      throw new AppError(`Self-assignment detected for participant: ${giverId}`, 500, 'SELF_ASSIGNMENT_DETECTED');
    }

    if (giversSeen.has(giverId)) {
      throw new AppError(`Duplicate giver assignment detected: ${giverId}`, 500, 'DUPLICATE_GIVER');
    }

    if (recipientsSeen.has(recipientId)) {
      throw new AppError(`Duplicate recipient assignment detected: ${recipientId}`, 500, 'DUPLICATE_RECIPIENT');
    }

    if (restrictedPairs.has(`${giverId}->${recipientId}`)) {
      throw new AppError(
        `Restricted pairing violated: ${giverId} -> ${recipientId}`,
        500,
        'RESTRICTION_VIOLATED'
      );
    }

    giversSeen.add(giverId);
    recipientsSeen.add(recipientId);
  }

  if (giversSeen.size !== activeIds.size || recipientsSeen.size !== activeIds.size) {
    throw new AppError('Matching does not cover all active participants', 500, 'INCOMPLETE_MATCHING');
  }

  return true;
};
