import crypto from 'crypto';
import { z } from 'zod';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import notificationService from '../services/notification.service.js';
import { v1Repository } from './v1.repository.js';
import { isRegistrationDeadlinePassed } from './v1.auth.js';
import {
  generateMatchingForEvent,
  getMatchingStatusForEvent,
  processDropoutForEvent
} from './v1.matching.js';

const VALID_EVENT_STATUSES = [
  'Draft',
  'Registration Open',
  'Matching Complete',
  'Active',
  'Completed',
  'Archived'
];
const VALID_GIFT_STATUSES = ['Not Purchased', 'Purchased', 'Dispatched', 'Delivered'];
const VALID_REG_STATUSES = ['Invited', 'Registered', 'Withdrawn'];
const VALID_WISHLIST_STATUSES = ['Not Started', 'In Progress', 'Completed'];

const wishlistItemSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1, 'Item title is required').max(150),
  description: z.string().max(1000).optional().default(''),
  category: z.enum(['Books', 'Tech', 'Cozy & Home', 'Food & Drink', 'Experiences', 'Other']).optional().default('Other'),
  estimatedPrice: z.coerce.number().min(0).max(100000).optional().default(0),
  priority: z.enum(['Must Have', 'Would Love', 'Surprise Me']).optional().default('Would Love'),
  url: z.string().max(500).optional()
});

function parseOrThrow(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new AppError(issue?.message || 'Validation failed', 400, 'VALIDATION_ERROR');
  }
  return result.data;
}

function generateInviteCode(name) {
  const prefix = name.replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'SANTA';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}

function validateDeadlineVsEventDate(registrationDeadline, eventDate) {
  if (!registrationDeadline || !eventDate) return;
  const regTs = Date.parse(registrationDeadline);
  const evtTs = Date.parse(eventDate);
  if (Number.isNaN(regTs) || Number.isNaN(evtTs)) {
    throw new AppError('Invalid date format for registrationDeadline or eventDate', 400, 'INVALID_DATE');
  }
  if (regTs > evtTs) {
    throw new AppError('Registration deadline cannot be after the exchange event date', 400, 'INVALID_DEADLINE');
  }
}

async function findEventOrThrow(eventId) {
  const evt = await v1Repository.getEventById(eventId);
  if (!evt) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }
  return evt;
}

async function findOwnedEventOrThrow(eventId, user) {
  const evt = await findEventOrThrow(eventId);
  if (user.role !== 'admin' && evt.organizerId !== user.id) {
    throw new AppError('Only the event organizer can manage this event', 403, 'FORBIDDEN');
  }
  return evt;
}

async function findParticipantForUser(eventId, user, { requireActive = false } = {}) {
  const emailLower = user.email.toLowerCase();
  const participants = await v1Repository.listParticipants(eventId);
  const participant = participants.find(
    (p) =>
      (p.userId === user.id || p.email.toLowerCase() === emailLower) &&
      (!requireActive || p.registrationStatus !== 'Withdrawn')
  );
  return participant || null;
}

function buildWishlistSummary(participant, eventId, items, updatedAt) {
  return {
    participantId: participant.id,
    participantName: participant.name,
    participantEmail: participant.email,
    department: participant.department,
    eventId: participant.eventId || eventId,
    status: participant.wishlistStatus,
    itemCount: items.length,
    preferencesNote: participant.notes || '',
    updatedAt: updatedAt || new Date().toISOString(),
    items: [...items]
  };
}

// ---- EVENTS ----

export const listEvents = asyncHandler(async (req, res) => {
  const events =
    req.v1User.role === 'admin'
      ? await v1Repository.listAllEvents()
      : await v1Repository.listEventsForOrganizer(req.v1User.id);
  events.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return res.status(200).json(events);
});

export const getMyEvents = asyncHandler(async (req, res) => {
  const participations = await v1Repository.listParticipationsForUser(req.v1User);
  const activeEventIds = Array.from(
    new Set(
      participations
        .filter((p) => p.registrationStatus !== 'Withdrawn')
        .map((p) => p.eventId)
    )
  );
  const events = (await Promise.all(activeEventIds.map((id) => v1Repository.getEventById(id))))
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return res.status(200).json(events);
});

export const getEventById = asyncHandler(async (req, res) => {
  const evt = await findEventOrThrow(req.params.eventId);
  const isParticipant = Boolean(await findParticipantForUser(evt.id, req.v1User));
  if (req.v1User.role !== 'admin' && evt.organizerId !== req.v1User.id && !isParticipant) {
    throw new AppError('You do not have access to this event', 403, 'FORBIDDEN');
  }
  return res.status(200).json(evt);
});

export const createEvent = asyncHandler(async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(3, 'Event name must be at least 3 characters').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    eventDate: z.string().trim().min(8).default('2026-12-24'),
    registrationDeadline: z.string().trim().min(8).default('2026-12-20'),
    minBudget: z.coerce.number().min(1, 'Minimum budget must be at least 1'),
    maxBudget: z.coerce.number().min(1, 'Maximum budget must be at least 1'),
    participantLimit: z.coerce.number().int().min(2, 'Participant limit must be at least 2').max(500),
    location: z.string().trim().max(200).optional().default('Virtual & Hybrid'),
    status: z.enum(VALID_EVENT_STATUSES).optional().default('Registration Open')
  });

  const body = parseOrThrow(schema, req.body || {});
  if (body.maxBudget < body.minBudget) {
    throw new AppError('Maximum budget must be greater than or equal to minimum budget', 400, 'INVALID_BUDGET');
  }
  validateDeadlineVsEventDate(body.registrationDeadline, body.eventDate);

  const newEvent = {
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    name: body.name,
    description: body.description,
    eventDate: body.eventDate,
    registrationDeadline: body.registrationDeadline,
    minBudget: body.minBudget,
    maxBudget: body.maxBudget,
    participantLimit: body.participantLimit,
    inviteCode: generateInviteCode(body.name),
    status: body.status,
    organizerId: req.v1User.id,
    location: body.location || 'Virtual & Hybrid',
    participantCount: 0,
    wishlistCompletedCount: 0,
    matchingCompleted: false,
    currentDrawVersion: 0,
    version: 1,
    createdAt: new Date().toISOString()
  };

  const created = await v1Repository.createEvent(newEvent);
  await v1Repository.addActivity(
    req.v1User.id,
    'Event Created',
    `Created "${created.name}" with invite code ${created.inviteCode}.`,
    'event'
  );
  await v1Repository.addLog('INFO', 'Data Store', `Event ${created.id} created by ${req.v1User.email}.`);
  return res.status(201).json(created);
});

export const updateEvent = asyncHandler(async (req, res) => {
  const existing = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const schema = z.object({
    name: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    eventDate: z.string().trim().min(8).optional(),
    registrationDeadline: z.string().trim().min(8).optional(),
    minBudget: z.coerce.number().min(1).optional(),
    maxBudget: z.coerce.number().min(1).optional(),
    participantLimit: z.coerce.number().int().min(2).max(500).optional(),
    location: z.string().trim().max(200).optional(),
    status: z.enum(VALID_EVENT_STATUSES).optional()
  });

  const updates = parseOrThrow(schema, req.body || {});
  const nextMin = updates.minBudget !== undefined ? updates.minBudget : existing.minBudget;
  const nextMax = updates.maxBudget !== undefined ? updates.maxBudget : existing.maxBudget;
  if (nextMax < nextMin) {
    throw new AppError('Maximum budget must be greater than or equal to minimum budget', 400, 'INVALID_BUDGET');
  }

  const nextDeadline = updates.registrationDeadline ?? existing.registrationDeadline;
  const nextEventDate = updates.eventDate ?? existing.eventDate;
  validateDeadlineVsEventDate(nextDeadline, nextEventDate);

  if (updates.participantLimit !== undefined && updates.participantLimit < (existing.participantCount || 0)) {
    throw new AppError(
      `Participant limit cannot be lower than current active participant count (${existing.participantCount})`,
      409,
      'INVALID_PARTICIPANT_LIMIT'
    );
  }

  const updated = await v1Repository.updateEvent(existing.id, updates, existing.version);
  return res.status(200).json(updated);
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const existing = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  await v1Repository.deleteEventCascade(existing);
  return res.status(204).send();
});

export const joinByCode = asyncHandler(async (req, res) => {
  const code = String(req.body?.inviteCode || '').trim().toUpperCase();
  if (!code) {
    throw new AppError('Invite code is required', 400, 'VALIDATION_ERROR');
  }

  const targetEvent = await v1Repository.getEventByInviteCode(code);
  if (!targetEvent) {
    throw new AppError('Invalid event invite code. Please verify and try again.', 404, 'INVALID_INVITE_CODE');
  }

  if (!['Registration Open', 'Active'].includes(targetEvent.status)) {
    throw new AppError(
      `Registration is closed for this event (status: ${targetEvent.status}).`,
      409,
      'REGISTRATION_CLOSED'
    );
  }

  if (isRegistrationDeadlinePassed(targetEvent.registrationDeadline)) {
    throw new AppError('The registration deadline for this event has passed.', 409, 'JOIN_DEADLINE_PASSED');
  }

  const participants = await v1Repository.listParticipants(targetEvent.id);
  const emailLower = req.v1User.email.toLowerCase();
  const existing = participants.find(
    (p) => p.userId === req.v1User.id || p.email.toLowerCase() === emailLower
  );

  const activeCount = participants.filter((p) => p.registrationStatus !== 'Withdrawn').length;

  if (existing) {
    if (existing.registrationStatus === 'Withdrawn') {
      if (targetEvent.matchingCompleted) {
        throw new AppError('Cannot rejoin an event after the Secret Santa draw has completed.', 409, 'DRAW_COMPLETED');
      }
      if (activeCount >= targetEvent.participantLimit) {
        throw new AppError(
          `Participant limit (${targetEvent.participantLimit}) reached for this event.`,
          409,
          'PARTICIPANT_LIMIT_REACHED'
        );
      }
      await v1Repository.putParticipant({ ...existing, userId: req.v1User.id, registrationStatus: 'Registered' });
      await v1Repository.recalculateEventCounts(targetEvent.id);
    }
    const refreshed = await findEventOrThrow(targetEvent.id);
    return res.status(200).json(refreshed);
  }

  if (activeCount >= targetEvent.participantLimit) {
    throw new AppError(
      `Participant limit (${targetEvent.participantLimit}) reached for this event.`,
      409,
      'PARTICIPANT_LIMIT_REACHED'
    );
  }

  const newParticipant = {
    id: `p-${crypto.randomUUID().slice(0, 8)}`,
    eventId: targetEvent.id,
    userId: req.v1User.id,
    name: req.v1User.name,
    email: emailLower,
    department: req.v1User.department || 'Guest',
    registrationStatus: 'Registered',
    wishlistStatus: 'Not Started',
    giftStatus: 'Not Purchased',
    joinedAt: new Date().toISOString().slice(0, 10)
  };

  await v1Repository.putParticipant(newParticipant, { requireNotExists: true });
  await v1Repository.recalculateEventCounts(targetEvent.id);
  await v1Repository.addActivity(
    targetEvent.organizerId,
    'Participant Joined',
    `${newParticipant.name} joined ${targetEvent.name}.`,
    'participant'
  );

  await notificationService.sendRegistrationConfirmation({
    event: {
      eventId: targetEvent.id,
      eventName: targetEvent.name,
      budgetMin: targetEvent.minBudget,
      budgetMax: targetEvent.maxBudget,
      exchangeDate: targetEvent.eventDate
    },
    participant: {
      userId: req.v1User.id,
      name: newParticipant.name,
      email: newParticipant.email
    }
  });

  const refreshed = await findEventOrThrow(targetEvent.id);
  return res.status(200).json(refreshed);
});

// ---- PARTICIPANTS ----

export const listParticipants = asyncHandler(async (req, res) => {
  await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const list = await v1Repository.listParticipants(req.params.eventId);
  return res.status(200).json(list);
});

export const addParticipant = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const schema = z.object({
    name: z.string().trim().min(2, 'Participant name is required').max(100),
    email: z.string().trim().email('Valid participant email is required'),
    department: z.string().trim().max(100).optional().default('General'),
    registrationStatus: z.enum(VALID_REG_STATUSES).optional().default('Registered')
  });

  const body = parseOrThrow(schema, req.body || {});
  const emailLower = body.email.toLowerCase();

  const participants = await v1Repository.listParticipants(event.id);
  const activeCount = participants.filter((p) => p.registrationStatus !== 'Withdrawn').length;
  if (activeCount >= event.participantLimit) {
    throw new AppError(
      `Participant limit (${event.participantLimit}) reached for this event.`,
      409,
      'PARTICIPANT_LIMIT_REACHED'
    );
  }

  if (participants.some((p) => p.email.toLowerCase() === emailLower)) {
    throw new AppError('A participant with this email is already in this event.', 409, 'DUPLICATE_PARTICIPANT');
  }

  const linkedUser = await v1Repository.findUserByEmail(emailLower);
  const newParticipant = {
    id: `p-${crypto.randomUUID().slice(0, 8)}`,
    eventId: event.id,
    ...(linkedUser ? { userId: linkedUser.id } : {}),
    name: body.name,
    email: emailLower,
    department: body.department || 'General',
    registrationStatus: body.registrationStatus,
    wishlistStatus: 'Not Started',
    giftStatus: 'Not Purchased',
    joinedAt: new Date().toISOString().slice(0, 10)
  };

  await v1Repository.putParticipant(newParticipant, { requireNotExists: true });
  await v1Repository.recalculateEventCounts(event.id);
  await v1Repository.addActivity(
    event.organizerId,
    'Participant Added',
    `${newParticipant.name} joined ${event.name}.`,
    'participant'
  );

  return res.status(201).json(newParticipant);
});

export const updateParticipant = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const target = await v1Repository.getParticipantById(event.id, req.params.participantId);
  if (!target) {
    throw new AppError('Participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }

  const schema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().optional(),
    department: z.string().trim().max(100).optional(),
    registrationStatus: z.enum(VALID_REG_STATUSES).optional(),
    wishlistStatus: z.enum(VALID_WISHLIST_STATUSES).optional(),
    giftStatus: z.enum(VALID_GIFT_STATUSES).optional(),
    notes: z.string().max(1000).optional()
  });

  const updates = parseOrThrow(schema, req.body || {});
  if (updates.email && updates.email.toLowerCase() !== target.email.toLowerCase()) {
    const all = await v1Repository.listParticipants(event.id);
    if (all.some((p) => p.id !== target.id && p.email.toLowerCase() === updates.email.toLowerCase())) {
      throw new AppError('Another participant with this email already exists in this event.', 409, 'DUPLICATE_PARTICIPANT');
    }
  }

  const updated = {
    ...target,
    ...(updates.name !== undefined ? { name: updates.name } : {}),
    ...(updates.email !== undefined ? { email: updates.email.toLowerCase() } : {}),
    ...(updates.department !== undefined ? { department: updates.department } : {}),
    ...(updates.registrationStatus !== undefined ? { registrationStatus: updates.registrationStatus } : {}),
    ...(updates.wishlistStatus !== undefined ? { wishlistStatus: updates.wishlistStatus } : {}),
    ...(updates.giftStatus !== undefined ? { giftStatus: updates.giftStatus } : {}),
    ...(updates.notes !== undefined ? { notes: updates.notes } : {})
  };

  await v1Repository.putParticipant(updated);
  await v1Repository.recalculateEventCounts(event.id);
  return res.status(200).json(updated);
});

export const deleteParticipant = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const target = await v1Repository.getParticipantById(event.id, req.params.participantId);
  if (!target) {
    throw new AppError('Participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }
  if (event.matchingCompleted && target.registrationStatus === 'Registered') {
    throw new AppError(
      'Use Dropout Manager to withdraw a participant after the Secret Santa draw is completed.',
      409,
      'USE_DROPOUT_MANAGER'
    );
  }

  await v1Repository.deleteParticipant(event.id, target.id);
  await v1Repository.recalculateEventCounts(event.id);
  return res.status(204).send();
});

// ---- RESTRICTIONS ----

export const listRestrictions = asyncHandler(async (req, res) => {
  await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const list = await v1Repository.listRestrictions(req.params.eventId);
  return res.status(200).json(list);
});

export const addRestriction = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  if (event.matchingCompleted || (event.currentDrawVersion || 0) > 0) {
    throw new AppError('Cannot modify restrictions after the Secret Santa draw has completed', 409, 'RESTRICTIONS_LOCKED');
  }

  const schema = z.object({
    giverId: z.string().min(1, 'giverId is required'),
    recipientId: z.string().min(1, 'recipientId is required'),
    reason: z.string().trim().max(200).optional().default('Organizer rule')
  });
  const { giverId, recipientId, reason } = parseOrThrow(schema, req.body || {});

  if (giverId === recipientId) {
    throw new AppError('Self-assignment is already blocked automatically by Gift-A-Way.', 400, 'SELF_RESTRICTION');
  }

  const [participants, existingRestrictions] = await Promise.all([
    v1Repository.listParticipants(event.id),
    v1Repository.listRestrictions(event.id)
  ]);

  const giver = participants.find((p) => p.id === giverId && p.registrationStatus !== 'Withdrawn');
  const recipient = participants.find((p) => p.id === recipientId && p.registrationStatus !== 'Withdrawn');
  if (!giver || !recipient) {
    throw new AppError('Both giver and recipient must be active participants in this event.', 400, 'INVALID_PARTICIPANT');
  }

  if (existingRestrictions.some((r) => r.giverId === giverId && r.recipientId === recipientId)) {
    throw new AppError('This restriction rule already exists for the selected pair.', 409, 'DUPLICATE_RESTRICTION');
  }

  const created = await v1Repository.addRestriction({
    id: `res-${crypto.randomUUID().slice(0, 8)}`,
    eventId: event.id,
    giverId,
    recipientId,
    reason: reason || 'Organizer rule',
    createdAt: new Date().toISOString()
  });

  return res.status(201).json(created);
});

export const deleteRestriction = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  if (event.matchingCompleted || (event.currentDrawVersion || 0) > 0) {
    throw new AppError('Cannot remove restrictions after the Secret Santa draw has completed', 409, 'RESTRICTIONS_LOCKED');
  }
  await v1Repository.deleteRestriction(event.id, req.params.restrictionId);
  return res.status(204).send();
});

// ---- MATCHING & DROPOUTS ----

export const getMatchingStatus = asyncHandler(async (req, res) => {
  await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const status = await getMatchingStatusForEvent(req.params.eventId);
  return res.status(200).json(status);
});

export const generateMatching = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const status = await generateMatchingForEvent(event.id, req.v1User.name);
  return res.status(200).json(status);
});

export const processDropout = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const { participantId, reason = '' } = req.body || {};

  if (!participantId) {
    throw new AppError('participantId is required', 400, 'VALIDATION_ERROR');
  }

  const result = await processDropoutForEvent(event.id, participantId, reason);
  if (!result) {
    throw new AppError('Participant not found', 404, 'PARTICIPANT_NOT_FOUND');
  }

  return res.status(200).json(result);
});

export const getReassignmentHistory = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  if (eventId) {
    await findOwnedEventOrThrow(eventId, req.v1User);
    const list = await v1Repository.listReassignmentHistoryForEvent(eventId);
    return res.status(200).json(list);
  }
  if (req.v1User.role === 'admin') {
    const events = await v1Repository.listAllEvents();
    const lists = await Promise.all(events.map((e) => v1Repository.listReassignmentHistoryForEvent(e.id)));
    return res.status(200).json(lists.flat().sort((a, b) => b.timestamp.localeCompare(a.timestamp)));
  }
  const list = await v1Repository.listReassignmentHistoryForOrganizer(req.v1User.id);
  return res.status(200).json(list);
});

// ---- PARTICIPANT PRIVATE ASSIGNMENT ----

export const getMyAssignment = asyncHandler(async (req, res) => {
  const eventId = String(req.query.eventId || '');
  if (!eventId) {
    throw new AppError('eventId query parameter is required', 400, 'VALIDATION_ERROR');
  }

  const event = await findEventOrThrow(eventId);
  const me = await findParticipantForUser(eventId, req.v1User, { requireActive: true });
  if (!me) {
    throw new AppError('You are not an active participant in this event.', 403, 'NOT_A_PARTICIPANT');
  }

  const drawVersion = event.currentDrawVersion || 0;
  if (!event.matchingCompleted || drawVersion < 1) {
    return res.status(200).json({
      eventId: event.id,
      eventName: event.name,
      eventDate: event.eventDate,
      minBudget: event.minBudget,
      maxBudget: event.maxBudget,
      matchingReady: false,
      isRevealed: false,
      giftStatus: me.giftStatus
    });
  }

  const assignment = await v1Repository.getAssignmentForGiver(eventId, drawVersion, me.id);
  if (!assignment?.recipientId) {
    return res.status(200).json({
      eventId: event.id,
      eventName: event.name,
      eventDate: event.eventDate,
      minBudget: event.minBudget,
      maxBudget: event.maxBudget,
      matchingReady: false,
      isRevealed: false,
      giftStatus: me.giftStatus
    });
  }

  const recipient = await v1Repository.getParticipantById(eventId, assignment.recipientId);

  return res.status(200).json({
    eventId: event.id,
    eventName: event.name,
    eventDate: event.eventDate,
    minBudget: event.minBudget,
    maxBudget: event.maxBudget,
    matchingReady: true,
    isRevealed: Boolean(assignment.isRevealed),
    giftStatus: me.giftStatus,
    ...(recipient
      ? {
          recipient: {
            participantId: recipient.id,
            name: recipient.name,
            department: recipient.department,
            bio: recipient.notes || 'Excited for the Secret Santa gift exchange!',
            giftPreferences: recipient.notes || 'Surprise me within the gift budget!',
            wishlistStatus: recipient.wishlistStatus
          }
        }
      : {})
  });
});

export const markAssignmentRevealed = asyncHandler(async (req, res) => {
  const eventId = String(req.body?.eventId || '');
  if (!eventId) {
    throw new AppError('eventId is required', 400, 'VALIDATION_ERROR');
  }
  const event = await findEventOrThrow(eventId);
  const me = await findParticipantForUser(eventId, req.v1User, { requireActive: true });
  if (!me) {
    throw new AppError('You are not an active participant in this event.', 403, 'NOT_A_PARTICIPANT');
  }
  if ((event.currentDrawVersion || 0) < 1) {
    throw new AppError('Secret Santa draw has not completed yet', 409, 'DRAW_NOT_READY');
  }

  await v1Repository.markAssignmentRevealed(eventId, event.currentDrawVersion, me.id);
  return res.status(204).send();
});

export const updateMyGiftStatus = asyncHandler(async (req, res) => {
  const { eventId, giftStatus } = req.body || {};
  if (!eventId || !VALID_GIFT_STATUSES.includes(giftStatus)) {
    throw new AppError('Valid eventId and giftStatus are required', 400, 'VALIDATION_ERROR');
  }
  const me = await findParticipantForUser(String(eventId), req.v1User, { requireActive: true });
  if (!me) {
    throw new AppError('You are not an active participant in this event.', 403, 'NOT_A_PARTICIPANT');
  }

  await v1Repository.putParticipant({ ...me, giftStatus });
  return res.status(200).json(giftStatus);
});

// ---- WISHLISTS ----

export const getMyWishlist = asyncHandler(async (req, res) => {
  const eventId = String(req.query.eventId || '');
  if (!eventId) {
    throw new AppError('eventId query parameter is required', 400, 'VALIDATION_ERROR');
  }

  const me = await findParticipantForUser(eventId, req.v1User);
  if (!me) {
    throw new AppError('You are not a participant in this event.', 403, 'NOT_A_PARTICIPANT');
  }

  const wl = await v1Repository.getWishlist(eventId, me.id);
  return res.status(200).json(buildWishlistSummary(me, eventId, wl?.items || [], wl?.updatedAt));
});

export const updateMyWishlist = asyncHandler(async (req, res) => {
  const schema = z.object({
    eventId: z.string().min(1, 'eventId is required'),
    items: z.array(wishlistItemSchema).max(50, 'Wishlist cannot exceed 50 items'),
    preferencesNote: z.string().max(1000).optional().default('')
  });

  const { eventId, items, preferencesNote } = parseOrThrow(schema, req.body || {});
  const me = await findParticipantForUser(eventId, req.v1User, { requireActive: true });
  if (!me) {
    throw new AppError('Active participant record not found for this event', 403, 'NOT_A_PARTICIPANT');
  }

  const savedWl = await v1Repository.saveWishlist(eventId, me.id, items);
  const nextStatus = items.length >= 2 ? 'Completed' : items.length === 1 ? 'In Progress' : 'Not Started';

  const updatedParticipant = {
    ...me,
    wishlistStatus: nextStatus,
    notes: preferencesNote
  };
  await v1Repository.putParticipant(updatedParticipant);
  await v1Repository.recalculateEventCounts(eventId);
  await v1Repository.addLambdaRun('giftaway-wishlist-privacy', 'Succeeded', 18, 128);

  return res.status(200).json(buildWishlistSummary(updatedParticipant, eventId, savedWl.items, savedWl.updatedAt));
});

export const getRecipientWishlist = asyncHandler(async (req, res) => {
  const eventId = String(req.query.eventId || '');
  if (!eventId) {
    throw new AppError('eventId query parameter is required', 400, 'VALIDATION_ERROR');
  }

  const event = await v1Repository.getEventById(eventId);
  if (!event || !event.matchingCompleted || (event.currentDrawVersion || 0) < 1) {
    return res.status(200).json(null);
  }

  const me = await findParticipantForUser(eventId, req.v1User, { requireActive: true });
  if (!me) {
    return res.status(200).json(null);
  }

  const assignment = await v1Repository.getAssignmentForGiver(eventId, event.currentDrawVersion, me.id);
  if (!assignment?.recipientId) {
    return res.status(200).json(null);
  }

  const [recipient, wl] = await Promise.all([
    v1Repository.getParticipantById(eventId, assignment.recipientId),
    v1Repository.getWishlist(eventId, assignment.recipientId)
  ]);
  if (!recipient) {
    return res.status(200).json(null);
  }

  return res.status(200).json(buildWishlistSummary(recipient, eventId, wl?.items || [], wl?.updatedAt));
});

export const listOrganizerWishlists = asyncHandler(async (req, res) => {
  const event = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const participants = await v1Repository.listParticipants(event.id);
  const active = participants.filter((p) => p.registrationStatus !== 'Withdrawn');
  const list = await Promise.all(
    active.map(async (p) => {
      const wl = await v1Repository.getWishlist(event.id, p.id);
      return buildWishlistSummary(p, event.id, wl?.items || [], wl?.updatedAt || p.joinedAt);
    })
  );
  return res.status(200).json(list);
});

// ---- NOTIFICATIONS ----

export const listNotifications = asyncHandler(async (req, res) => {
  const scope = String(req.query.scope || '').toLowerCase();
  if (req.v1User.role === 'admin' && scope !== 'participant') {
    const events = await v1Repository.listAllEvents();
    const lists = await Promise.all(events.map((e) => v1Repository.listNotificationsForEvent(e.id)));
    return res.status(200).json(lists.flat().sort((a, b) => b.sentAt.localeCompare(a.sentAt)));
  }
  if (scope === 'organizer') {
    const list = await v1Repository.listNotificationsForOrganizer(req.v1User.id);
    return res.status(200).json(list);
  }
  if (scope === 'participant' || req.v1User.role === 'participant') {
    const list = await v1Repository.listNotificationsForEmail(req.v1User.email);
    return res.status(200).json(list);
  }
  const list = await v1Repository.listNotificationsForOrganizer(req.v1User.id);
  return res.status(200).json(list);
});

export const sendNotification = asyncHandler(async (req, res) => {
  const schema = z.object({
    eventId: z.string().min(1, 'eventId is required'),
    type: z.string().min(1, 'type is required'),
    recipientEmail: z.string().trim().email('Valid recipient email is required'),
    recipientName: z.string().trim().max(100).optional(),
    subject: z.string().trim().min(1, 'Subject is required').max(200),
    message: z.string().trim().min(1, 'Message is required').max(4000)
  });

  const body = parseOrThrow(schema, req.body || {});
  const evt = await findOwnedEventOrThrow(body.eventId, req.v1User);

  const sendResult = await notificationService.sendCustomNotification({
    eventId: evt.id,
    recipientUserId: body.recipientEmail.toLowerCase(),
    recipientEmail: body.recipientEmail.toLowerCase(),
    type: body.type,
    subject: body.subject,
    message: body.message
  });

  const item = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    eventId: evt.id,
    eventName: evt.name,
    type: body.type,
    recipientEmail: body.recipientEmail.toLowerCase(),
    recipientName: body.recipientName || body.recipientEmail,
    subject: body.subject,
    message: body.message,
    status: sendResult.status === 'SENT' ? 'Delivered' : 'Failed',
    sesMessageId: sendResult.messageId || sendResult.notificationId,
    sentAt: new Date().toISOString(),
    read: false
  };

  await v1Repository.addNotification(item, evt.organizerId);
  await v1Repository.addLambdaRun(
    'giftaway-holiday-mailer',
    sendResult.status === 'SENT' ? 'Succeeded' : 'Failed',
    64,
    128
  );
  await v1Repository.addLog(
    sendResult.status === 'SENT' ? 'INFO' : 'ERROR',
    'Mailer',
    `Notification "${body.type}" to ${item.recipientEmail}: ${item.status}.`
  );

  return res.status(201).json(item);
});

export const inviteParticipantsByEmail = asyncHandler(async (req, res) => {
  const evt = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const schema = z.object({
    emails: z.array(z.string().trim().email()).min(1).max(50)
  });
  const { emails } = parseOrThrow(schema, req.body || {});

  const results = await Promise.all(
    emails.map(async (recipientEmail) => {
      const sendResult = await notificationService.sendEventInvitation({
        event: {
          eventId: evt.id,
          eventName: evt.name,
          budgetMin: evt.minBudget,
          budgetMax: evt.maxBudget,
          exchangeDate: evt.eventDate,
          joinDeadline: evt.registrationDeadline,
          inviteCode: evt.inviteCode
        },
        recipientEmail
      });

      const notif = {
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        eventId: evt.id,
        eventName: evt.name,
        type: 'Event Invitation',
        recipientEmail: recipientEmail.toLowerCase(),
        recipientName: recipientEmail,
        subject: `You're invited to Secret Santa: ${evt.name}!`,
        message: `Use invite code ${evt.inviteCode} to join before ${evt.registrationDeadline}.`,
        status: sendResult.status === 'SENT' ? 'Delivered' : 'Failed',
        sesMessageId: sendResult.messageId || sendResult.notificationId,
        sentAt: new Date().toISOString(),
        read: false
      };
      await v1Repository.addNotification(notif, evt.organizerId);
      return sendResult;
    })
  );

  return res.status(200).json({ inviteCode: evt.inviteCode, results });
});

export const remindEventParticipants = asyncHandler(async (req, res) => {
  const evt = await findOwnedEventOrThrow(req.params.eventId, req.v1User);
  const participants = await v1Repository.listParticipants(evt.id);
  const active = participants.filter((p) => p.registrationStatus !== 'Withdrawn');

  const results = await Promise.all(
    active.map(async (p) => {
      const sendResult = await notificationService.sendEventReminder({
        event: {
          eventId: evt.id,
          eventName: evt.name,
          exchangeDate: evt.eventDate
        },
        participant: {
          userId: p.userId || p.id,
          name: p.name,
          email: p.email
        }
      });

      await v1Repository.addNotification(
        {
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          eventId: evt.id,
          eventName: evt.name,
          type: 'Event Reminder',
          recipientEmail: p.email,
          recipientName: p.name,
          subject: `Reminder: ${evt.name} gift exchange is on ${evt.eventDate}`,
          message: `Friendly reminder that the "${evt.name}" gift exchange takes place on ${evt.eventDate}.`,
          status: sendResult.status === 'SENT' ? 'Delivered' : 'Failed',
          sesMessageId: sendResult.messageId || sendResult.notificationId,
          sentAt: new Date().toISOString(),
          read: false
        },
        evt.organizerId
      );
      return sendResult;
    })
  );

  return res.status(200).json({ sentTo: active.length, results });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  await v1Repository.markNotificationRead(req.params.id, req.v1User);
  return res.status(204).send();
});

// ---- ANALYTICS, SETTINGS & ADMIN MONITORING ----

export const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const ownedEvents =
    req.v1User.role === 'admin'
      ? await v1Repository.listAllEvents()
      : await v1Repository.listEventsForOrganizer(req.v1User.id);

  const participantLists = await Promise.all(ownedEvents.map((e) => v1Repository.listParticipants(e.id)));
  const historyLists = await Promise.all(ownedEvents.map((e) => v1Repository.listMatchingHistory(e.id)));

  const eventParticipants = participantLists.flat();
  const activeParticipants = eventParticipants.filter((p) => p.registrationStatus !== 'Withdrawn');
  const withdrawnCount = eventParticipants.filter((p) => p.registrationStatus === 'Withdrawn').length;
  const completedWishlists = activeParticipants.filter((p) => p.wishlistStatus === 'Completed').length;

  const statusCounts = {
    'Not Purchased': 0,
    Purchased: 0,
    Dispatched: 0,
    Delivered: 0
  };
  for (const p of activeParticipants) {
    if (statusCounts[p.giftStatus] !== undefined) {
      statusCounts[p.giftStatus] += 1;
    }
  }

  const relevantHistory = historyLists.flat();
  const successfulRuns = relevantHistory.filter(
    (h) => h.status === 'Valid Perfect Matching' || h.status === 'Reassigned'
  ).length;
  const matchingSuccessRate =
    relevantHistory.length > 0
      ? Number(((successfulRuns / relevantHistory.length) * 100).toFixed(1))
      : 100;

  return res.status(200).json({
    totalEvents: ownedEvents.length,
    totalParticipants: activeParticipants.length,
    matchingSuccessRate,
    wishlistCompletionRate:
      activeParticipants.length > 0
        ? Math.round((completedWishlists / activeParticipants.length) * 100)
        : 0,
    dropoutRate:
      eventParticipants.length > 0
        ? Number(((withdrawnCount / eventParticipants.length) * 100).toFixed(1))
        : 0,
    registrationTrends: [
      {
        date: new Date().toISOString().slice(0, 10),
        registrations: activeParticipants.length,
        wishlists: completedWishlists
      }
    ],
    giftStatusBreakdown: [
      { name: 'Not Purchased', value: statusCounts['Not Purchased'], color: '#A51D2D' },
      { name: 'Purchased', value: statusCounts.Purchased, color: '#D6B76C' },
      { name: 'Dispatched', value: statusCounts.Dispatched, color: '#176B45' },
      { name: 'Delivered', value: statusCounts.Delivered, color: '#17243A' }
    ],
    eventActivityOverTime: [
      {
        month: new Date().toLocaleString('en-US', { month: 'short' }),
        events: ownedEvents.length,
        matches: ownedEvents.filter((e) => e.matchingCompleted).length,
        dropouts: withdrawnCount
      }
    ],
    wishlistByStatus: [
      {
        status: 'Completed',
        count: activeParticipants.filter((p) => p.wishlistStatus === 'Completed').length
      },
      {
        status: 'In Progress',
        count: activeParticipants.filter((p) => p.wishlistStatus === 'In Progress').length
      },
      {
        status: 'Not Started',
        count: activeParticipants.filter((p) => p.wishlistStatus === 'Not Started').length
      }
    ]
  });
});

export const getActivityFeed = asyncHandler(async (req, res) => {
  if (req.v1User.role === 'admin') {
    const events = await v1Repository.listAllEvents();
    const orgIds = Array.from(new Set(events.map((e) => e.organizerId)));
    const feeds = await Promise.all(orgIds.map((oid) => v1Repository.listActivityForOrganizer(oid, 15)));
    return res
      .status(200)
      .json(feeds.flat().sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp))).slice(0, 30));
  }
  const feed = await v1Repository.listActivityForOrganizer(req.v1User.id, 30);
  return res.status(200).json(feed);
});

export const getOrganizerSettings = asyncHandler(async (req, res) => {
  const settings = await v1Repository.getOrganizerSettings(req.v1User.id, req.v1User.name);
  return res.status(200).json(settings);
});

export const updateOrganizerSettings = asyncHandler(async (req, res) => {
  const schema = z.object({
    displayName: z.string().trim().min(1).max(100).optional(),
    organization: z.string().trim().max(120).optional(),
    defaultMinBudget: z.coerce.number().min(1).optional(),
    defaultMaxBudget: z.coerce.number().min(1).optional(),
    defaultParticipantLimit: z.coerce.number().int().min(2).max(500).optional(),
    autoSendWishlistReminders: z.boolean().optional(),
    emailNotificationsEnabled: z.boolean().optional(),
    requireEmailVerification: z.boolean().optional(),
    twoFactorReminder: z.boolean().optional()
  });

  const updates = parseOrThrow(schema, req.body || {});
  const current = await v1Repository.getOrganizerSettings(req.v1User.id, req.v1User.name);
  const next = { ...current, ...updates };
  const saved = await v1Repository.saveOrganizerSettings(req.v1User.id, next);
  return res.status(200).json(saved);
});

export const getSystemMonitoring = asyncHandler(async (_req, res) => {
  const [tel, events] = await Promise.all([
    v1Repository.getTelemetrySnapshot(),
    v1Repository.listAllEvents()
  ]);
  const notificationLists = await Promise.all(events.map((e) => v1Repository.listNotificationsForEvent(e.id)));
  const notifications = notificationLists.flat();

  const liveRequests = Number(tel.counters.liveRequests || 0);
  const liveErrors = Number(tel.counters.liveErrors || 0);
  const totalLatencyMs = Number(tel.counters.totalLatencyMs || 0);

  const avgLatencyMs = liveRequests > 0 ? Math.round(totalLatencyMs / liveRequests) : 0;
  const errorRate = liveRequests > 0 ? Number(((liveErrors / liveRequests) * 100).toFixed(2)) : 0;

  const deliveredCount = notifications.filter((n) => n.status === 'Delivered').length;
  const failedCount = notifications.filter((n) => n.status === 'Failed').length;
  const bounceRate = notifications.length > 0 ? Number(((failedCount / notifications.length) * 100).toFixed(2)) : 0;

  const countByType = (type) => {
    const matching = notifications.filter((n) => n.type === type);
    return {
      sent: matching.length,
      delivered: matching.filter((n) => n.status === 'Delivered').length,
      bounced: matching.filter((n) => n.status === 'Failed').length
    };
  };

  return res.status(200).json({
    totalApiRequests24h: liveRequests,
    apiErrorRate: errorRate,
    avgLatencyMs,
    lambdaHealth: errorRate > 20 ? 'Degraded' : 'Healthy',
    dynamodbStatus: 'Active',
    sesBounceRate: bounceRate,
    lambdaExecutions: tel.lambdaExecutions,
    apiTrafficSeries: [
      {
        hour: new Date().toISOString().slice(11, 16),
        requests: liveRequests,
        errors: liveErrors,
        p95Ms: avgLatencyMs
      }
    ],
    databaseOperations: [
      {
        table: env.dynamodbMainTable,
        readCapacityUnits: Math.max(1, events.length * 2),
        writeCapacityUnits: Math.max(1, deliveredCount),
        avgLatencyMs: avgLatencyMs || 8,
        status: 'Optimal'
      },
      {
        table: env.dynamodbAssignmentsTable,
        readCapacityUnits: Math.max(1, events.filter((e) => e.matchingCompleted).length * 2),
        writeCapacityUnits: 1,
        avgLatencyMs: avgLatencyMs || 6,
        status: 'Optimal'
      }
    ],
    emailDeliverability: [
      { template: 'AssignmentReady', ...countByType('Assignment Ready') },
      { template: 'WishlistReminder', ...countByType('Wishlist Reminder') },
      { template: 'EventInvitation', ...countByType('Event Invitation') },
      { template: 'EventReminder', ...countByType('Event Reminder') },
      { template: 'ReassignmentUpdate', ...countByType('Reassignment Update') }
    ],
    recentLogs: tel.recentLogs
  });
});
