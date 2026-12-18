import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import eventService from '../services/event.service.js';

const parsePagination = (query) => {
  const limit = Math.min(Math.max(parseInt(query.limit || '20', 10) || 20, 1), 100);
  let cursor = null;
  if (query.cursor) {
    try {
      cursor = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8'));
    } catch {
      cursor = null;
    }
  }
  return { limit, cursor };
};

const encodeCursor = (cursor) => {
  if (!cursor) return null;
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
};

export const createEvent = asyncHandler(async (req, res) => {
  const event = await eventService.createEvent(req.user.userId, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Event created successfully',
    data: event
  });
});

export const listMyEvents = asyncHandler(async (req, res) => {
  const { limit, cursor } = parsePagination(req.query);
  const result = await eventService.listUserEvents(req.user.userId, { limit, cursor });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Events retrieved successfully',
    data: result.items,
    meta: { nextCursor: encodeCursor(result.nextCursor), count: result.items.length }
  });
});

export const getEventDetails = asyncHandler(async (req, res) => {
  const event = await eventService.getEventDetails(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event details retrieved',
    data: event
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const updated = await eventService.updateEvent(req.params.eventId, req.user.userId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event updated successfully',
    data: updated
  });
});

export const cancelEvent = asyncHandler(async (req, res) => {
  const cancelled = await eventService.cancelEvent(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event cancelled successfully',
    data: cancelled
  });
});

export const closeRegistration = asyncHandler(async (req, res) => {
  const updated = await eventService.closeRegistration(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event registration closed',
    data: updated
  });
});

export const completeEvent = asyncHandler(async (req, res) => {
  const updated = await eventService.completeEvent(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event marked as completed',
    data: updated
  });
});

export const sendInvitations = asyncHandler(async (req, res) => {
  const result = await eventService.sendEventInvitations(
    req.params.eventId,
    req.user.userId,
    req.body.emails
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Invitations dispatched',
    data: result
  });
});

export const sendReminders = asyncHandler(async (req, res) => {
  const result = await eventService.sendEventReminders(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event reminders dispatched',
    data: result
  });
});

export const getOrganizerDashboard = asyncHandler(async (req, res) => {
  const dashboard = await eventService.getOrganizerDashboard(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Organizer dashboard retrieved',
    data: dashboard
  });
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const { limit, cursor } = parsePagination(req.query);
  const logs = await eventService.getAuditLogs(req.params.eventId, req.user.userId, { limit, cursor });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Audit logs retrieved',
    data: logs.items,
    meta: { nextCursor: encodeCursor(logs.nextCursor), count: logs.items.length }
  });
});
