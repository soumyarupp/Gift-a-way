import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import assignmentService from '../services/assignment.service.js';

export const generateDraw = asyncHandler(async (req, res) => {
  const result = await assignmentService.generateDraw(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Secret Santa draw generated successfully',
    data: result
  });
});

export const getDrawStatus = asyncHandler(async (req, res) => {
  const status = await assignmentService.getDrawStatus(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Draw status retrieved',
    data: status
  });
});

export const getMyAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.getMyAssignment(req.params.eventId, req.user.userId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Your Secret Santa assignment retrieved',
    data: assignment
  });
});

export const reassignDraw = asyncHandler(async (req, res) => {
  const result = await assignmentService.reassignDraw(req.params.eventId, req.user.userId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Secret Santa assignments updated',
    data: result
  });
});
