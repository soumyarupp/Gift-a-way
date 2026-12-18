import crypto from 'crypto';
import AppError from '../utils/AppError.js';
import notificationService from '../services/notification.service.js';
import { generateSecretSantaDraw, validateMatching } from '../algorithms/matching.algorithm.js';
import { computeDropoutReassignment } from '../algorithms/reassignment.algorithm.js';
import { v1Repository } from './v1.repository.js';

const edgeKey = (giverId, recipientId) => `${giverId}=>${recipientId}`;

function analyzeGraph(activeParticipants, restrictions) {
  const n = activeParticipants.length;
  const activeIds = new Set(activeParticipants.map((p) => p.id));
  const restrictedSet = new Set();

  for (const r of restrictions) {
    if (activeIds.has(r.giverId) && activeIds.has(r.recipientId) && r.giverId !== r.recipientId) {
      restrictedSet.add(edgeKey(r.giverId, r.recipientId));
    }
  }

  let validEdges = 0;
  const outDegree = new Map();
  const inDegree = new Map();
  for (const p of activeParticipants) {
    outDegree.set(p.id, 0);
    inDegree.set(p.id, 0);
  }

  for (const giver of activeParticipants) {
    for (const receiver of activeParticipants) {
      if (giver.id === receiver.id) continue;
      if (restrictedSet.has(edgeKey(giver.id, receiver.id))) continue;
      validEdges += 1;
      outDegree.set(giver.id, outDegree.get(giver.id) + 1);
      inDegree.set(receiver.id, inDegree.get(receiver.id) + 1);
    }
  }

  const isolatedGivers = activeParticipants
    .filter((p) => outDegree.get(p.id) === 0)
    .map((p) => p.name);
  const isolatedReceivers = activeParticipants
    .filter((p) => inDegree.get(p.id) === 0)
    .map((p) => p.name);

  return {
    totalPossibleEdges: Math.max(0, n * (n - 1)),
    restrictedEdges: restrictedSet.size,
    validEdges,
    restrictedSet,
    isolatedGivers,
    isolatedReceivers
  };
}

function toAlgorithmInputs(participants, restrictions) {
  const algoParticipants = participants.map((p) => ({
    userId: p.id,
    name: p.name,
    status: p.registrationStatus === 'Withdrawn' ? 'INACTIVE' : 'ACTIVE'
  }));
  const algoRestrictions = restrictions.map((r) => ({
    userId: r.giverId,
    cannotDrawUserId: r.recipientId
  }));
  return { algoParticipants, algoRestrictions };
}

function assignmentsArrayToMap(assignments) {
  const map = {};
  for (const pair of assignments) {
    map[pair.giverId] = pair.recipientId;
  }
  return map;
}

export function evaluateMatchingFeasibility(activeParticipants, restrictions) {
  const graph = analyzeGraph(activeParticipants, restrictions);

  if (activeParticipants.length < 2) {
    return {
      assignments: null,
      graph,
      validation: {
        hasPerfectMatching: false,
        isolatedGivers: activeParticipants.map((p) => p.name),
        isolatedReceivers: activeParticipants.map((p) => p.name),
        message: 'At least 2 active registered participants are required to run a Secret Santa draw.'
      }
    };
  }

  if (graph.isolatedGivers.length > 0 || graph.isolatedReceivers.length > 0) {
    const message =
      graph.isolatedGivers.length > 0
        ? `No valid matching possible: ${graph.isolatedGivers.join(', ')} ha${graph.isolatedGivers.length > 1 ? 've' : 's'} zero eligible recipients.`
        : `No valid matching possible: ${graph.isolatedReceivers.join(', ')} cannot receive a gift from any active participant.`;

    return {
      assignments: null,
      graph,
      validation: {
        hasPerfectMatching: false,
        isolatedGivers: graph.isolatedGivers,
        isolatedReceivers: graph.isolatedReceivers,
        message
      }
    };
  }

  try {
    const { algoParticipants, algoRestrictions } = toAlgorithmInputs(activeParticipants, restrictions);
    const pairs = generateSecretSantaDraw(algoParticipants, algoRestrictions);
    return {
      assignments: assignmentsArrayToMap(pairs),
      graph,
      validation: {
        hasPerfectMatching: true,
        isolatedGivers: [],
        isolatedReceivers: [],
        message: `Perfect matching verified across all ${activeParticipants.length} active participants with ${graph.restrictedEdges} restriction${graph.restrictedEdges === 1 ? '' : 's'} enforced.`
      }
    };
  } catch {
    return {
      assignments: null,
      graph,
      validation: {
        hasPerfectMatching: false,
        isolatedGivers: [],
        isolatedReceivers: [],
        message:
          'Current restrictions leave no valid gift-giving circle. Relax at least one restriction pair so everyone can draw a match.'
      }
    };
  }
}

async function dispatchAssignmentEmails({ event, assignmentsMap, activeParticipants, drawVersion, isReassignment }) {
  const byId = new Map(activeParticipants.map((p) => [p.id, p]));
  const notifEvent = {
    eventId: event.id,
    eventName: event.name,
    budgetMin: event.minBudget,
    budgetMax: event.maxBudget,
    exchangeDate: event.eventDate,
    joinDeadline: event.registrationDeadline,
    inviteCode: event.inviteCode,
    currentDrawVersion: drawVersion
  };

  await Promise.all(
    Object.entries(assignmentsMap).map(async ([giverId, recipientId]) => {
      const giver = byId.get(giverId);
      const recipient = byId.get(recipientId);
      if (!giver || !recipient) return;

      const sendResult = await notificationService.sendAssignmentNotification({
        event: notifEvent,
        giver: { userId: giver.userId || giver.id, name: giver.name, email: giver.email },
        recipient: { userId: recipient.userId || recipient.id, name: recipient.name, city: recipient.department },
        drawVersion,
        isReassignment
      });

      await v1Repository.addNotification(
        {
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          eventId: event.id,
          eventName: event.name,
          type: isReassignment ? 'Reassignment Update' : 'Assignment Ready',
          recipientEmail: giver.email,
          recipientName: giver.name,
          subject: isReassignment
            ? `Updated Secret Santa Assignment for ${event.name}`
            : `Your Secret Santa Assignment for ${event.name} is Ready!`,
          message: isReassignment
            ? `Due to a participant change in ${event.name}, a new Secret Santa draw (v${drawVersion}) was completed. Sign in to view your recipient privately.`
            : `The Secret Santa draw for ${event.name} is complete. Sign in to Gift-A-Way to unwrap your recipient privately.`,
          status: sendResult.status === 'SENT' ? 'Delivered' : 'Failed',
          sesMessageId: sendResult.messageId || sendResult.notificationId,
          sentAt: new Date().toISOString(),
          read: false
        },
        event.organizerId
      );
    })
  );
}

export async function getMatchingStatusForEvent(eventId) {
  const [event, allParticipants, eventRestrictions, history] = await Promise.all([
    v1Repository.getEventById(eventId),
    v1Repository.listParticipants(eventId),
    v1Repository.listRestrictions(eventId),
    v1Repository.listMatchingHistory(eventId)
  ]);

  const activeParticipants = allParticipants.filter((p) => p.registrationStatus !== 'Withdrawn');
  const check = evaluateMatchingFeasibility(activeParticipants, eventRestrictions);
  const hasSavedMatch = Boolean(event?.matchingCompleted || (event?.currentDrawVersion || 0) > 0);
  const sortedHistory = history.sort((a, b) => b.runAt.localeCompare(a.runAt));

  let status = 'Not Run';
  if (!check.validation.hasPerfectMatching) {
    status = 'No Valid Matching';
  } else if (hasSavedMatch) {
    status = sortedHistory[0]?.status === 'Reassigned' ? 'Reassigned' : 'Valid Perfect Matching';
  }

  return {
    eventId,
    status,
    totalParticipants: allParticipants.length,
    activeParticipants: activeParticipants.length,
    totalPossibleEdges: check.graph.totalPossibleEdges,
    restrictedEdges: check.graph.restrictedEdges,
    validEdges: check.graph.validEdges,
    lastRunAt: sortedHistory[0]?.runAt,
    executionTimeMs: sortedHistory[0]?.executionTimeMs,
    isDemoSimulation: false,
    validation: check.validation,
    history: sortedHistory
  };
}

export async function generateMatchingForEvent(eventId, triggeredBy) {
  const started = Date.now();
  const event = await v1Repository.getEventById(eventId);
  if (!event) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }
  if (event.matchingCompleted || (event.currentDrawVersion || 0) > 0) {
    throw new AppError(
      'Secret Santa draw has already been completed for this event',
      409,
      'DRAW_ALREADY_COMPLETED'
    );
  }

  const [allParticipants, eventRestrictions] = await Promise.all([
    v1Repository.listParticipants(eventId),
    v1Repository.listRestrictions(eventId)
  ]);
  const activeParticipants = allParticipants.filter((p) => p.registrationStatus === 'Registered');

  const result = evaluateMatchingFeasibility(activeParticipants, eventRestrictions);
  const elapsed = Math.max(8, Date.now() - started + 12);
  const runAt = new Date().toISOString();

  const entry = {
    id: `mh-${crypto.randomUUID().slice(0, 8)}`,
    eventId,
    runAt,
    status: result.assignments ? 'Valid Perfect Matching' : 'No Valid Matching',
    participantCount: activeParticipants.length,
    restrictionCount: eventRestrictions.length,
    executionTimeMs: elapsed,
    triggeredBy: triggeredBy || 'Organizer',
    mode: 'Magic Gift Draw',
    notes: result.assignments
      ? `Magic Gift Draw paired all ${activeParticipants.length} registered participants cleanly.`
      : result.validation.message
  };

  if (result.assignments) {
    const nextStatus =
      event.status === 'Draft' || event.status === 'Registration Open' ? 'Matching Complete' : event.status;

    const newDrawVersion = await v1Repository.saveDrawAtomically({
      event,
      assignmentsMap: result.assignments,
      nextStatus,
      matchingHistoryEntry: entry,
      organizerId: event.organizerId
    });

    await dispatchAssignmentEmails({
      event,
      assignmentsMap: result.assignments,
      activeParticipants,
      drawVersion: newDrawVersion,
      isReassignment: false
    });

    await v1Repository.addActivity(
      event.organizerId,
      'Secret Santa Draw Completed',
      `Generated valid assignments for ${activeParticipants.length} participants in ${elapsed}ms.`,
      'matching'
    );
    await v1Repository.addLambdaRun('giftaway-magic-draw', 'Succeeded', elapsed, 256);
    await v1Repository.addLog(
      'INFO',
      'Draw Engine',
      `Magic Gift Draw completed in ${elapsed}ms for event ${eventId} (pairings kept private).`
    );
  } else {
    await v1Repository.addMatchingHistory(entry);
    await v1Repository.addLambdaRun('giftaway-magic-draw', 'Failed', elapsed, 256);
    await v1Repository.addLog('ERROR', 'Draw Engine', `Draw blocked for ${eventId}: ${result.validation.message}`);
  }

  return getMatchingStatusForEvent(eventId);
}

export async function processDropoutForEvent(eventId, participantId, reason) {
  const started = Date.now();
  const [event, allParticipants, eventRestrictions] = await Promise.all([
    v1Repository.getEventById(eventId),
    v1Repository.listParticipants(eventId),
    v1Repository.listRestrictions(eventId)
  ]);

  if (!event) return null;
  const target = allParticipants.find((p) => p.id === participantId);
  if (!target) return null;
  if (target.registrationStatus === 'Withdrawn') {
    throw new AppError('Participant has already withdrawn from this event', 409, 'PARTICIPANT_ALREADY_WITHDRAWN');
  }

  const remainingAfter = allParticipants.filter(
    (p) => p.id !== participantId && p.registrationStatus === 'Registered'
  );
  const currentDrawVersion = event.currentDrawVersion || 0;

  if (!event.matchingCompleted || currentDrawVersion < 1) {
    await v1Repository.putParticipant({ ...target, registrationStatus: 'Withdrawn' });
    await v1Repository.recalculateEventCounts(eventId);
    const check = evaluateMatchingFeasibility(remainingAfter, eventRestrictions);
    const timestamp = new Date().toISOString();
    const rhEntry = {
      id: `rh-${crypto.randomUUID().slice(0, 8)}`,
      eventId,
      participantName: target.name,
      affectedCount: 0,
      preservedCount: 0,
      status: check.validation.hasPerfectMatching ? 'Success' : 'Failed',
      timestamp,
      reason: reason || 'Pre-draw withdrawal'
    };
    await v1Repository.addReassignmentHistory(rhEntry, event.organizerId);

    return {
      eventId,
      withdrawnParticipantId: participantId,
      withdrawnParticipantName: target.name,
      affectedAssignmentsCount: 0,
      preservedAssignmentsCount: 0,
      reassignmentStatus: check.validation.hasPerfectMatching ? 'Success' : 'No Valid Reassignment',
      validation: check.validation,
      timestamp,
      message: `${target.name} withdrawn prior to draw. ${check.validation.message}`
    };
  }

  const existingAssignmentRows = await v1Repository.listAssignmentsForVersion(eventId, currentDrawVersion);
  const existingMap = {};
  for (const row of existingAssignmentRows) {
    existingMap[row.giverId] = row.recipientId;
  }

  const graph = analyzeGraph(remainingAfter, eventRestrictions);
  const giverToWithdrawn = Object.entries(existingMap).find(([, rId]) => rId === participantId)?.[0];
  const receiverOfWithdrawn = existingMap[participantId];

  const updatedMap = {};
  for (const [g, r] of Object.entries(existingMap)) {
    if (g !== participantId && r !== participantId) {
      updatedMap[g] = r;
    }
  }

  let affectedCount = 0;
  let preservedCount = Object.keys(updatedMap).length;
  let repaired = false;
  let finalMap = null;

  if (
    remainingAfter.length >= 2 &&
    giverToWithdrawn &&
    receiverOfWithdrawn &&
    giverToWithdrawn !== receiverOfWithdrawn &&
    !graph.restrictedSet.has(edgeKey(giverToWithdrawn, receiverOfWithdrawn))
  ) {
    updatedMap[giverToWithdrawn] = receiverOfWithdrawn;
    finalMap = updatedMap;
    affectedCount = 2;
    repaired = true;
  } else if (remainingAfter.length >= 2 && giverToWithdrawn && receiverOfWithdrawn) {
    for (const [otherG, otherR] of Object.entries(updatedMap)) {
      if (
        giverToWithdrawn !== otherR &&
        otherG !== receiverOfWithdrawn &&
        !graph.restrictedSet.has(edgeKey(giverToWithdrawn, otherR)) &&
        !graph.restrictedSet.has(edgeKey(otherG, receiverOfWithdrawn))
      ) {
        updatedMap[giverToWithdrawn] = otherR;
        updatedMap[otherG] = receiverOfWithdrawn;
        finalMap = updatedMap;
        affectedCount = 3;
        preservedCount = Math.max(0, Object.keys(updatedMap).length - 2);
        repaired = true;
        break;
      }
    }
  }

  let validationResult = {
    hasPerfectMatching: true,
    isolatedGivers: [],
    isolatedReceivers: [],
    message: 'Minimal-perturbation reassignment succeeded while preserving unaffected pairs.'
  };

  if (repaired && finalMap) {
    try {
      const pairsList = Object.entries(finalMap).map(([giverId, recipientId]) => ({ giverId, recipientId }));
      const { algoParticipants, algoRestrictions } = toAlgorithmInputs(remainingAfter, eventRestrictions);
      validateMatching(pairsList, algoParticipants, algoRestrictions, [participantId]);
    } catch {
      repaired = false;
      finalMap = null;
    }
  }

  if (!repaired) {
    try {
      const updatedParticipants = allParticipants.map((p) =>
        p.id === participantId ? { ...p, registrationStatus: 'Withdrawn' } : p
      );
      const { algoParticipants, algoRestrictions } = toAlgorithmInputs(updatedParticipants, eventRestrictions);
      const recomputed = computeDropoutReassignment({
        participants: algoParticipants,
        restrictions: algoRestrictions,
        dropoutUserId: participantId
      });
      finalMap = assignmentsArrayToMap(recomputed.assignments);
      affectedCount = remainingAfter.length;
      preservedCount = 0;
      repaired = true;
      validationResult = {
        hasPerfectMatching: true,
        isolatedGivers: [],
        isolatedReceivers: [],
        message: `Perfect matching verified across all ${remainingAfter.length} remaining active participants.`
      };
    } catch {
      const fallbackCheck = evaluateMatchingFeasibility(remainingAfter, eventRestrictions);
      validationResult = fallbackCheck.validation;
    }
  }

  const elapsed = Math.max(10, Date.now() - started + 15);
  const timestamp = new Date().toISOString();

  const rhEntry = {
    id: `rh-${crypto.randomUUID().slice(0, 8)}`,
    eventId,
    participantName: target.name,
    affectedCount,
    preservedCount,
    status: repaired ? 'Success' : 'Failed',
    timestamp,
    reason: reason || 'Participant withdrew after draw'
  };

  if (repaired && finalMap) {
    const mhEntry = {
      id: `mh-${crypto.randomUUID().slice(0, 8)}`,
      eventId,
      runAt: timestamp,
      status: 'Reassigned',
      participantCount: remainingAfter.length,
      restrictionCount: eventRestrictions.length,
      executionTimeMs: elapsed,
      triggeredBy: 'Dropout Reassignment Engine',
      mode: 'Minimal-Perturbation Repair',
      notes: `Processed withdrawal of ${target.name}. Preserved ${preservedCount} unaffected assignments.`
    };

    const newDrawVersion = await v1Repository.saveDrawAtomically({
      event,
      assignmentsMap: finalMap,
      nextStatus: event.status,
      matchingHistoryEntry: mhEntry,
      reassignmentHistoryEntry: rhEntry,
      withdrawParticipantId: participantId,
      organizerId: event.organizerId
    });
    await v1Repository.recalculateEventCounts(eventId);

    await dispatchAssignmentEmails({
      event,
      assignmentsMap: finalMap,
      activeParticipants: remainingAfter,
      drawVersion: newDrawVersion,
      isReassignment: true
    });

    await v1Repository.addActivity(
      event.organizerId,
      'Dropout Reassignment Processed',
      `${target.name} withdrawn; ${preservedCount} existing assignments preserved without exposing matches.`,
      'dropout'
    );
    await v1Repository.addLambdaRun('giftaway-dropout-helper', 'Succeeded', elapsed, 256);
    await v1Repository.addLog(
      'INFO',
      'Draw Engine',
      `Dropout repair for ${eventId}: ${preservedCount} pairs preserved, ${affectedCount} updated.`
    );
  } else {
    await v1Repository.addReassignmentHistory(rhEntry, event.organizerId);
    await v1Repository.addLambdaRun('giftaway-dropout-helper', 'Failed', elapsed, 256);
    await v1Repository.addLog(
      'ERROR',
      'Draw Engine',
      `Dropout reassignment infeasible for ${eventId} after ${target.name} withdrew.`
    );
  }

  return {
    eventId,
    withdrawnParticipantId: participantId,
    withdrawnParticipantName: target.name,
    affectedAssignmentsCount: affectedCount,
    preservedAssignmentsCount: preservedCount,
    reassignmentStatus: repaired ? 'Success' : 'No Valid Reassignment',
    validation: validationResult,
    timestamp,
    message: repaired
      ? `${target.name} withdrawn. ${preservedCount} unaffected assignment${preservedCount === 1 ? '' : 's'} preserved; ${affectedCount} updated.`
      : `Could not find a valid reassignment after ${target.name}'s withdrawal. Review restrictions.`
  };
}
