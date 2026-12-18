import express from 'express';
import * as assignmentController from '../controllers/assignment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireOrganizer } from '../middleware/role.middleware.js';
import validate from '../middleware/validation.middleware.js';
import { reassignSchema } from '../validators/assignment.validator.js';

const router = express.Router({ mergeParams: true });

router.use(authenticate);

router.post('/draw', requireOrganizer, assignmentController.generateDraw);
router.get('/draw-status', assignmentController.getDrawStatus);
router.get('/my-assignment', assignmentController.getMyAssignment);
router.post('/reassign', requireOrganizer, validate(reassignSchema), assignmentController.reassignDraw);

export default router;
