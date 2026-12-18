import express from 'express';
import AppError from '../utils/AppError.js';
import logger from '../utils/logger.js';
import { v1Repository } from './v1.repository.js';
import {
  authenticateV1,
  demoLoginV1,
  forgotPasswordV1,
  getMyProfileV1,
  loginV1,
  logoutV1,
  refreshV1,
  registerV1,
  requireV1Role,
  resendVerificationV1,
  resetPasswordV1,
  updateMyProfileV1,
  verifyEmailV1
} from './v1.auth.js';
import * as ctrl from './v1.controllers.js';

const router = express.Router();

// Record live telemetry for /v1 requests in DynamoDB (best-effort)
router.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - start;
    void v1Repository.recordTelemetryMetric({
      isError: res.statusCode >= 400,
      durationMs
    });
  });
  next();
});

// Health
router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'UP', service: 'gift-a-way-v1', timestamp: new Date().toISOString() });
});

// Public Auth
router.post('/auth/login', loginV1);
router.post('/auth/register', registerV1);
router.post('/auth/verify-email', verifyEmailV1);
router.post('/auth/resend-verification', resendVerificationV1);
router.post('/auth/forgot-password', forgotPasswordV1);
router.post('/auth/reset-password', resetPasswordV1);
router.post('/auth/refresh', refreshV1);
router.post('/auth/demo', demoLoginV1);

// Protected Routes
router.use(authenticateV1);

router.post('/auth/logout', logoutV1);

// User Profile
router.get('/users/me', getMyProfileV1);
router.put('/users/me', updateMyProfileV1);
router.patch('/users/me', updateMyProfileV1);

// Events (static segments before :eventId)
router.get('/events/me', ctrl.getMyEvents);
router.post('/events/join', ctrl.joinByCode);
router.get('/events/dropout/history', requireV1Role('organizer', 'admin'), ctrl.getReassignmentHistory);

router.get('/events', requireV1Role('organizer', 'admin'), ctrl.listEvents);
router.post('/events', requireV1Role('organizer', 'admin'), ctrl.createEvent);
router.get('/events/:eventId', ctrl.getEventById);
router.put('/events/:eventId', requireV1Role('organizer', 'admin'), ctrl.updateEvent);
router.patch('/events/:eventId', requireV1Role('organizer', 'admin'), ctrl.updateEvent);
router.delete('/events/:eventId', requireV1Role('organizer', 'admin'), ctrl.deleteEvent);
router.post('/events/:eventId/invite', requireV1Role('organizer', 'admin'), ctrl.inviteParticipantsByEmail);
router.post('/events/:eventId/remind', requireV1Role('organizer', 'admin'), ctrl.remindEventParticipants);

// Participants
router.get('/events/:eventId/participants', requireV1Role('organizer', 'admin'), ctrl.listParticipants);
router.post('/events/:eventId/participants', requireV1Role('organizer', 'admin'), ctrl.addParticipant);
router.put(
  '/events/:eventId/participants/:participantId',
  requireV1Role('organizer', 'admin'),
  ctrl.updateParticipant
);
router.delete(
  '/events/:eventId/participants/:participantId',
  requireV1Role('organizer', 'admin'),
  ctrl.deleteParticipant
);

// Restrictions
router.get('/events/:eventId/restrictions', requireV1Role('organizer', 'admin'), ctrl.listRestrictions);
router.post('/events/:eventId/restrictions', requireV1Role('organizer', 'admin'), ctrl.addRestriction);
router.delete(
  '/events/:eventId/restrictions/:restrictionId',
  requireV1Role('organizer', 'admin'),
  ctrl.deleteRestriction
);

// Matching & Dropouts
router.get('/events/:eventId/matching/status', requireV1Role('organizer', 'admin'), ctrl.getMatchingStatus);
router.post('/events/:eventId/matching/generate', requireV1Role('organizer', 'admin'), ctrl.generateMatching);
router.post('/events/:eventId/dropout', requireV1Role('organizer', 'admin'), ctrl.processDropout);
router.get('/events/:eventId/dropout/history', requireV1Role('organizer', 'admin'), ctrl.getReassignmentHistory);

// Organizer Wishlist Monitoring
router.get('/events/:eventId/wishlists', requireV1Role('organizer', 'admin'), ctrl.listOrganizerWishlists);

// Participant Private Assignment
router.get('/assignments/me', ctrl.getMyAssignment);
router.post('/assignments/me/reveal', ctrl.markAssignmentRevealed);
router.put('/assignments/me/gift-status', ctrl.updateMyGiftStatus);

// Participant Wishlists
router.get('/wishlists/me', ctrl.getMyWishlist);
router.put('/wishlists/me', ctrl.updateMyWishlist);
router.get('/wishlists/recipient', ctrl.getRecipientWishlist);

// Notifications
router.get('/notifications', ctrl.listNotifications);
router.post('/notifications', requireV1Role('organizer', 'admin'), ctrl.sendNotification);
router.put('/notifications/:id/read', ctrl.markNotificationRead);

// Analytics, Settings & Admin Monitoring
router.get('/analytics', requireV1Role('organizer', 'admin'), ctrl.getAnalyticsOverview);
router.get('/analytics/activity', requireV1Role('organizer', 'admin'), ctrl.getActivityFeed);
router.get('/settings/organizer', requireV1Role('organizer', 'admin'), ctrl.getOrganizerSettings);
router.put('/settings/organizer', requireV1Role('organizer', 'admin'), ctrl.updateOrganizerSettings);
router.get('/admin/monitoring', requireV1Role('admin'), ctrl.getSystemMonitoring);

// 404 for unknown /v1 routes
router.use((req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
});

// Frontend-compatible error envelope: { message, code }
router.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const code = err.errorCode || 'INTERNAL_ERROR';
  const message =
    !err.isOperational && statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'An unexpected error occurred';

  if (statusCode >= 500) {
    logger.error('Unhandled v1 server error', { path: req.originalUrl, method: req.method, error: err });
  } else {
    logger.warn('Operational v1 API error', { path: req.originalUrl, method: req.method, statusCode, code, message });
  }

  return res.status(statusCode).json({
    message,
    code,
    ...(err.details ? { details: err.details } : {})
  });
});

export default router;
