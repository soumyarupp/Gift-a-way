import express from 'express';
import * as restrictionController from '../controllers/restriction.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validation.middleware.js';
import { createRestrictionSchema } from '../validators/restriction.validator.js';

const router = express.Router({ mergeParams: true });

router.use(authenticate);

router.post('/restrictions', validate(createRestrictionSchema), restrictionController.addRestriction);
router.get('/restrictions/me', restrictionController.getMyRestrictions);
router.delete('/restrictions/:restrictionId', restrictionController.removeRestriction);

export default router;
