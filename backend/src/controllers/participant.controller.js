import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import participantService from '../services/participant.service.js';

export const joinEvent = asyncHandler(async (req, res) => {
  const participant = await participantService.joinEvent(req.params.eventId, req.user.userId, {
    inviteCode: req.body?.inviteCode,
    userClaims: req.user
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Joined event successfully',
    data: participant
  });
});

export const joinEventByCode = asyncHandler(async (req, res) => {
  const participant = await participantService.joinEventByCode(req.body.inviteCode, req.user.userId, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Joined event successfully',
    data: participant
  });
});

export const getParticipants = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10) || 50, 1), 100);
  let cursor = null;
  if (req.query.cursor) {
    try {
      cursor = JSON.parse(Buffer.from(req.query.cursor, 'base64url').toString('utf8'));
    } catch {
      cursor = null;
    }
  }
  const result = await participantService.getEventParticipants(req.params.eventId, req.user.userId, {
    status: req.query.status || null,
    limit,
    cursor
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Participants retrieved',
    data: result.items,
    meta: {
      count: result.items.length,
      nextCursor: result.nextCursor ? Buffer.from(JSON.stringify(result.nextCursor)).toString('base64url') : null
    }
  });
});

export const getMyParticipant = asyncHandler(async (req, res) => {
  const participant = await participantService.getMyParticipantRecord(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Participant profile retrieved',
    data: participant
  });
});

export const updateMyParticipant = asyncHandler(async (req, res) => {
  const updated = await participantService.updateMyParticipantDetails(
    req.params.eventId,
    req.user.userId,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Participant details updated',
    data: updated
  });
});

export const leaveEvent = asyncHandler(async (req, res) => {
  const result = await participantService.leaveEvent(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: result.reassigned
      ? 'Left event and triggered Secret Santa reassignment for remaining participants'
      : 'Left event successfully',
    data: result
  });
});

export const markInactive = asyncHandler(async (req, res) => {
  const result = await participantService.markParticipantInactive(
    req.params.eventId,
    req.user.userId,
    req.params.userId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Participant marked inactive',
    data: result
  });
});
