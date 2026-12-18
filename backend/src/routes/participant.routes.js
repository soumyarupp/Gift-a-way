import express from 'express';
import * as participantController from '../controllers/participant.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireOrganizer } from '../middleware/role.middleware.js';
import validate from '../middleware/validation.middleware.js';
import { updateParticipantSchema } from '../validators/participant.validator.js';

const router = express.Router({ mergeParams: true });

router.use(authenticate);

router.get('/participants', participantController.getParticipants);
router.get('/participants/me', participantController.getMyParticipant);
router.patch('/participants/me', validate(updateParticipantSchema), participantController.updateMyParticipant);
router.post('/leave', participantController.leaveEvent);
router.post('/participants/:userId/inactive', requireOrganizer, participantController.markInactive);

export default router;
