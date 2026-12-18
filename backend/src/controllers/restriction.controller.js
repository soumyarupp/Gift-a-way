import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import restrictionService from '../services/restriction.service.js';

export const addRestriction = asyncHandler(async (req, res) => {
  const restriction = await restrictionService.addRestriction(
    req.params.eventId,
    req.user.userId,
    req.body.cannotDrawUserId
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Restriction added successfully',
    data: restriction
  });
});

export const getMyRestrictions = asyncHandler(async (req, res) => {
  const restrictions = await restrictionService.getMyRestrictions(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Restrictions retrieved',
    data: restrictions
  });
});

export const removeRestriction = asyncHandler(async (req, res) => {
  const result = await restrictionService.removeRestriction(
    req.params.eventId,
    req.user.userId,
    req.params.restrictionId
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Restriction removed successfully',
    data: result
  });
});
