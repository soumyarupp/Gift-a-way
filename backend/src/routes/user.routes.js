import express from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validation.middleware.js';
import {
  registerSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  loginSchema,
  refreshTokenSchema,
  updateUserSchema,
  forgotPasswordSchema,
  resetPasswordSchema
} from '../validators/auth.validator.js';

export const authRouter = express.Router();
authRouter.post('/register', validate(registerSchema), userController.register);
authRouter.post('/verify-email', validate(verifyEmailSchema), userController.verifyEmail);
authRouter.post('/resend-verification', validate(resendVerificationSchema), userController.resendVerification);
authRouter.post('/login', validate(loginSchema), userController.login);
authRouter.post('/refresh', validate(refreshTokenSchema), userController.refreshToken);
authRouter.post('/logout', authenticate, userController.logout);
authRouter.post('/forgot-password', validate(forgotPasswordSchema), userController.forgotPassword);
authRouter.post('/reset-password', validate(resetPasswordSchema), userController.resetPassword);

export const userRouter = express.Router();
userRouter.use(authenticate);
userRouter.get('/me', userController.getMyProfile);
userRouter.patch('/me', validate(updateUserSchema), userController.updateMyProfile);
