import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import userService from '../services/user.service.js';

export const register = asyncHandler(async (req, res) => {
  const result = await userService.register(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'User registered successfully. Please verify your email.',
    data: result
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await userService.verifyEmail(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Email verified successfully',
    data: result
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const result = await userService.resendVerification(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Verification code resent',
    data: result
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await userService.login(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: result
  });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const result = await userService.refresh(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Token refreshed successfully',
    data: result
  });
});

export const logout = asyncHandler(async (req, res) => {
  const result = await userService.logout({
    accessToken: req.user.accessToken,
    refreshToken: req.body?.refreshToken
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully',
    data: result
  });
});

export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await userService.getProfile(req.user.userId, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User profile retrieved',
    data: profile
  });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const updated = await userService.updateProfile(req.user.userId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User profile updated',
    data: updated
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await userService.forgotPassword(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'If an account exists for that email, a password reset code has been sent.',
    data: result
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await userService.resetPassword(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password has been reset successfully. You may now sign in.',
    data: result
  });
});
