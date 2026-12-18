import express from 'express';
import * as eventController from '../controllers/event.controller.js';
import * as participantController from '../controllers/participant.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireOrganizer } from '../middleware/role.middleware.js';
import validate from '../middleware/validation.middleware.js';
import {
  createEventSchema,
  updateEventSchema,
  joinEventSchema,
  joinByCodeSchema,
  inviteEmailsSchema
} from '../validators/event.validator.js';

const router = express.Router();

router.use(authenticate);

router.post('/', validate(createEventSchema), eventController.createEvent);
router.get('/', eventController.listMyEvents);
router.post('/join', validate(joinByCodeSchema), participantController.joinEventByCode);

router.get('/:eventId', eventController.getEventDetails);
router.patch('/:eventId', requireOrganizer, validate(updateEventSchema), eventController.updateEvent);
router.delete('/:eventId', requireOrganizer, eventController.cancelEvent);

router.post('/:eventId/join', validate(joinEventSchema), participantController.joinEvent);
router.post('/:eventId/close-registration', requireOrganizer, eventController.closeRegistration);
router.post('/:eventId/complete', requireOrganizer, eventController.completeEvent);
router.post('/:eventId/invite', requireOrganizer, validate(inviteEmailsSchema), eventController.sendInvitations);
router.post('/:eventId/remind', requireOrganizer, eventController.sendReminders);

router.get('/:eventId/dashboard', requireOrganizer, eventController.getOrganizerDashboard);
router.get('/:eventId/audit-logs', requireOrganizer, eventController.getAuditLogs);

export default router;
