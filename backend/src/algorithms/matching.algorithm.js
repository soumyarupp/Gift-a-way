import AppError from '../utils/AppError.js';
import { validateMatching } from './matching.validator.js';

/**
 * Unbiased Fisher-Yates shuffle. Returns a new shuffled array without mutating input.
 */
export const shuffleCandidates = (candidates, randomFn = Math.random) => {
  const arr = [...candidates];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/**
 * Computes valid recipient IDs for a given giver, excluding self and directed restrictions.
 */
export const generatePossibleRecipients = (giverId, activeParticipants, restrictedRecipientIds = new Set()) => {
  const validRecipients = [];
  for (const candidate of activeParticipants) {
    if (candidate.userId === giverId) continue;
    if (restrictedRecipientIds.has(candidate.userId)) continue;
    validRecipients.push(candidate.userId);
  }
  return validRecipients;
};

/**
 * Builds a directed bipartite adjacency list:
 * Left side  = Givers (userId)
 * Right side = Eligible Recipients (userId)
 */
export const buildMatchingGraph = (activeParticipants, restrictions = [], randomFn = Math.random) => {
  const restrictionsByGiver = new Map();
  for (const restriction of restrictions) {
    if (!restrictionsByGiver.has(restriction.userId)) {
      restrictionsByGiver.set(restriction.userId, new Set());
    }
    restrictionsByGiver.get(restriction.userId).add(restriction.cannotDrawUserId);
  }

  const graph = new Map();
  for (const giver of activeParticipants) {
    const restrictedSet = restrictionsByGiver.get(giver.userId) || new Set();
    const candidates = generatePossibleRecipients(giver.userId, activeParticipants, restrictedSet);
    graph.set(giver.userId, shuffleCandidates(candidates, randomFn));
  }

  return graph;
};

/**
 * Kuhn's DFS augmenting-path algorithm for maximum bipartite matching.
 * Backtracks across previously matched pairs when a greedy choice would hit a dead end.
 */
export const findAugmentingPath = (giverId, graph, recipientToGiver, visitedRecipients) => {
  const possibleRecipients = graph.get(giverId) || [];

  for (const recipientId of possibleRecipients) {
    if (visitedRecipients.has(recipientId)) {
      continue;
    }
    visitedRecipients.add(recipientId);

    const currentGiver = recipientToGiver.get(recipientId);
    if (!currentGiver || findAugmentingPath(currentGiver, graph, recipientToGiver, visitedRecipients)) {
      recipientToGiver.set(recipientId, giverId);
      return true;
    }
  }

  return false;
};

/**
 * Runs randomized augmenting-path matching over all active participants.
 * Time complexity: O(V * E), where V = number of participants and E = number of valid edges.
 */
export const generateMatching = (graph, participantIds, randomFn = Math.random) => {
  const shuffledGivers = shuffleCandidates(participantIds, randomFn);
  const recipientToGiver = new Map();

  for (const giverId of shuffledGivers) {
    const visitedRecipients = new Set();
    const matched = findAugmentingPath(giverId, graph, recipientToGiver, visitedRecipients);
    if (!matched) {
      throw new AppError(
        'No valid Secret Santa matching exists under the current participant restrictions. Please review restrictions.',
        422,
        'IMPOSSIBLE_MATCHING'
      );
    }
  }

  const assignments = [];
  for (const [recipientId, giverId] of recipientToGiver.entries()) {
    assignments.push({ giverId, recipientId });
  }

  return assignments;
};

/**
 * Top-level Secret Santa draw engine:
 * 1. Verifies at least 2 active participants exist
 * 2. Filters out restrictions involving non-active participants
 * 3. Builds randomized bipartite graph
 * 4. Runs augmenting-path matching (never falls back to unrestricted random assignment)
 * 5. Validates all mathematical constraints before returning
 */
export const generateSecretSantaDraw = (activeParticipants, restrictions = [], options = {}) => {
  const randomFn = options.randomFn || Math.random;

  if (!Array.isArray(activeParticipants) || activeParticipants.length < 2) {
    throw new AppError(
      'At least 2 active participants are required to generate a Secret Santa draw',
      422,
      'INSUFFICIENT_PARTICIPANTS'
    );
  }

  const activeIdSet = new Set(activeParticipants.map((p) => p.userId));
  const activeRestrictions = restrictions.filter(
    (r) => activeIdSet.has(r.userId) && activeIdSet.has(r.cannotDrawUserId)
  );

  const graph = buildMatchingGraph(activeParticipants, activeRestrictions, randomFn);
  for (const [giverId, candidates] of graph.entries()) {
    if (candidates.length === 0) {
      throw new AppError(
        `Participant ${giverId} has no eligible recipients under current restrictions`,
        422,
        'IMPOSSIBLE_MATCHING'
      );
    }
  }

  const participantIds = activeParticipants.map((p) => p.userId);
  const assignments = generateMatching(graph, participantIds, randomFn);

  validateMatching(assignments, activeParticipants, activeRestrictions);

  return assignments;
};

export { validateMatching };
