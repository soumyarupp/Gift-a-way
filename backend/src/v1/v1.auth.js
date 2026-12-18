import crypto from 'crypto';
import { z } from 'zod';
import env from '../config/env.js';
import cognitoProvider from '../config/cognito.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { v1Repository } from './v1.repository.js';
import { computeInitials, ensureLocalV1Seeded, sanitizeUser } from './v1.store.js';

const SESSION_TTL_SECONDS = 3600;

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

const verifyEmailSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  code: z.string().trim().min(4, 'Verification code is required').max(12)
});

const resendSchema = z.object({
  email: z.string().trim().email('Enter a valid email address')
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address')
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  code: z.string().trim().min(4, 'Reset code is required').max(12),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
  email: z.string().trim().email().optional()
});

function parseOrThrow(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message
    }));
    throw new AppError(details[0]?.message || 'Validation failed', 400, 'VALIDATION_ERROR', details);
  }
  return result.data;
}

function buildSessionResponse(user, tokens) {
  const ttlSeconds = Number(tokens.expiresIn || SESSION_TTL_SECONDS);
  return {
    user: sanitizeUser(user),
    accessToken: tokens.accessToken,
    idToken: tokens.idToken,
    refreshToken: tokens.refreshToken,
    expiresAt: Date.now() + ttlSeconds * 1000,
    provider: 'cognito'
  };
}

export function isRegistrationDeadlinePassed(registrationDeadline) {
  if (!registrationDeadline) return false;
  const ts = Date.parse(registrationDeadline);
  if (Number.isNaN(ts)) return false;
  const effectiveDeadline = /^\d{4}-\d{2}-\d{2}$/.test(registrationDeadline)
    ? ts + 24 * 60 * 60 * 1000 - 1
    : ts;
  return Date.now() > effectiveDeadline;
}

export const authenticateV1 = async (req, res, next) => {
  try {
    await ensureLocalV1Seeded();

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is missing', 401, 'MISSING_TOKEN'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is missing', 401, 'MISSING_TOKEN'));
    }

    const decoded = await cognitoProvider.verifyAccessToken(token);
    if (!decoded || !decoded.sub) {
      return next(new AppError('Invalid token payload', 401, 'INVALID_TOKEN'));
    }

    let user = await v1Repository.findUserById(decoded.sub);
    if (!user && decoded.email) {
      user = await v1Repository.findUserByEmail(decoded.email);
    }

    if (!user) {
      let claims = decoded;
      if (!claims.email) {
        try {
          claims = await cognitoProvider.getUserClaims(token);
        } catch {
          claims = decoded;
        }
      }
      if (claims.email) {
        const name = claims.name || claims.email.split('@')[0];
        user = await v1Repository.createUser({
          id: decoded.sub,
          name,
          email: claims.email.toLowerCase(),
          role: 'participant',
          department: claims.city || 'Holiday Guest',
          bio: 'Joined Gift-A-Way for the 2026 Holiday Season.',
          giftPreferences: '',
          avatarInitials: computeInitials(name),
          cognitoSub: decoded.sub
        });
      }
    }

    if (!user) {
      return next(new AppError('User account not found', 401, 'USER_NOT_FOUND'));
    }

    req.v1User = sanitizeUser(user);
    req.v1AccessToken = token;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireV1Role = (...allowedRoles) => (req, res, next) => {
  if (!req.v1User) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }
  if (!allowedRoles.includes(req.v1User.role)) {
    return next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
  }
  return next();
};

export const loginV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();
  const { email, password } = parseOrThrow(loginSchema, req.body || {});
  const normalizedEmail = email.toLowerCase();

  let tokens;
  try {
    tokens = await cognitoProvider.login({ email: normalizedEmail, password });
  } catch (error) {
    await v1Repository.addLog('WARN', 'Auth Service', `Failed sign-in attempt for ${normalizedEmail}.`);
    throw error;
  }

  let user = await v1Repository.findUserById(tokens.userId);
  if (!user) {
    user = await v1Repository.findUserByEmail(normalizedEmail);
  }
  if (!user) {
    const fallbackName = tokens.name || normalizedEmail.split('@')[0];
    user = await v1Repository.createUser({
      id: tokens.userId,
      name: fallbackName,
      email: normalizedEmail,
      role: 'participant',
      department: tokens.city || 'Holiday Guest',
      avatarInitials: computeInitials(fallbackName),
      cognitoSub: tokens.userId
    });
  }

  await v1Repository.addLog('INFO', 'Auth Service', `User ${user.email} signed in (${user.role}).`);
  return res.status(200).json(buildSessionResponse(user, tokens));
});

export const registerV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();

  const registerSchema = z.object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().email('Enter a valid email address'),
    password:
      env.authMode === 'aws'
        ? z
            .string()
            .min(8, 'Password must be at least 8 characters')
            .max(128)
            .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
            .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
            .regex(/[0-9]/, 'Password must contain at least one number')
        : z.string().min(6, 'Password must be at least 6 characters').max(128),
    role: z.enum(['organizer', 'participant']).optional().default('participant'),
    department: z.string().trim().max(100).optional().default('Holiday Guest'),
    inviteCode: z.string().trim().max(32).optional().default(''),
    requireVerification: z.boolean().optional().default(false)
  });

  const parsed = parseOrThrow(registerSchema, req.body || {});
  const email = parsed.email.toLowerCase();
  const department = parsed.department || 'Holiday Guest';

  const existingProfile = await v1Repository.findUserByEmail(email);
  if (existingProfile) {
    throw new AppError('An account with this email already exists.', 409, 'USER_EXISTS');
  }

  const autoConfirmLocal = env.authMode === 'local' && !parsed.requireVerification;
  const authResult = await cognitoProvider.signUp({
    email,
    password: parsed.password,
    name: parsed.name,
    city: department,
    autoConfirmLocal,
    role: parsed.role
  });

  const newUser = await v1Repository.createUser({
    id: authResult.userId,
    name: parsed.name,
    email,
    role: parsed.role,
    department,
    bio: 'Joined Gift-A-Way for the 2026 Holiday Season.',
    giftPreferences: '',
    avatarInitials: computeInitials(parsed.name),
    cognitoSub: authResult.userId
  });

  if (parsed.inviteCode && parsed.role === 'participant') {
    const targetEvent = await v1Repository.getEventByInviteCode(parsed.inviteCode);
    if (
      targetEvent &&
      ['Registration Open', 'Active'].includes(targetEvent.status) &&
      !isRegistrationDeadlinePassed(targetEvent.registrationDeadline)
    ) {
      const participants = await v1Repository.listParticipants(targetEvent.id);
      const activeCount = participants.filter((p) => p.registrationStatus !== 'Withdrawn').length;
      const already = participants.some((p) => p.email.toLowerCase() === email);
      if (activeCount < targetEvent.participantLimit && !already) {
        await v1Repository.putParticipant({
          id: `p-${crypto.randomUUID().slice(0, 8)}`,
          eventId: targetEvent.id,
          userId: newUser.id,
          name: newUser.name,
          email: newUser.email,
          department: newUser.department,
          registrationStatus: 'Registered',
          wishlistStatus: 'Not Started',
          giftStatus: 'Not Purchased',
          joinedAt: new Date().toISOString().slice(0, 10)
        });
        await v1Repository.recalculateEventCounts(targetEvent.id);
        await v1Repository.addActivity(
          targetEvent.organizerId,
          'Participant Registered',
          `${newUser.name} joined ${targetEvent.name}.`,
          'participant'
        );
      }
    }
  }

  await v1Repository.addLog('INFO', 'Auth Service', `Registered new ${parsed.role} account for ${newUser.email}.`);

  if (!authResult.userConfirmed) {
    return res.status(201).json({
      requiresVerification: true,
      user: sanitizeUser(newUser),
      codeDeliveryDetails: authResult.codeDeliveryDetails,
      ...(authResult.localVerificationCode
        ? { localVerificationCode: authResult.localVerificationCode }
        : {})
    });
  }

  const tokens = await cognitoProvider.login({ email, password: parsed.password });
  return res.status(201).json(buildSessionResponse(newUser, tokens));
});

export const verifyEmailV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();
  const { email, code } = parseOrThrow(verifyEmailSchema, req.body || {});
  const result = await cognitoProvider.confirmSignUp({ email: email.toLowerCase(), code });
  return res.status(200).json(result);
});

export const resendVerificationV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();
  const { email } = parseOrThrow(resendSchema, req.body || {});
  const result = await cognitoProvider.resendConfirmationCode({ email: email.toLowerCase() });
  return res.status(200).json(result);
});

export const forgotPasswordV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();
  const { email } = parseOrThrow(forgotPasswordSchema, req.body || {});
  const result = await cognitoProvider.forgotPassword({ email: email.toLowerCase() });
  return res.status(200).json({
    message: 'If an account exists for that email, a password reset code has been sent.',
    ...result
  });
});

export const resetPasswordV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();
  const { email, code, newPassword } = parseOrThrow(resetPasswordSchema, req.body || {});
  const result = await cognitoProvider.confirmForgotPassword({
    email: email.toLowerCase(),
    code,
    newPassword
  });
  return res.status(200).json(result);
});

export const refreshV1 = asyncHandler(async (req, res) => {
  await ensureLocalV1Seeded();
  const { refreshToken, email } = parseOrThrow(refreshSchema, req.body || {});
  const tokens = await cognitoProvider.refresh({ refreshToken, username: email });
  const ttlSeconds = Number(tokens.expiresIn || SESSION_TTL_SECONDS);
  return res.status(200).json({
    accessToken: tokens.accessToken,
    idToken: tokens.idToken,
    expiresAt: Date.now() + ttlSeconds * 1000,
    tokenType: tokens.tokenType
  });
});

export const logoutV1 = asyncHandler(async (req, res) => {
  const result = await cognitoProvider.logout({
    accessToken: req.v1AccessToken,
    refreshToken: req.body?.refreshToken
  });
  return res.status(200).json(result);
});

export const demoLoginV1 = asyncHandler(async (req, res) => {
  if (env.authMode !== 'local' || env.nodeEnv === 'production') {
    throw new AppError('Demo quick-login is disabled in production mode', 403, 'DEMO_LOGIN_DISABLED');
  }

  await ensureLocalV1Seeded();

  const role = req.body?.role;
  if (!['organizer', 'participant', 'admin'].includes(role)) {
    throw new AppError('Valid role (organizer, participant, admin) is required', 400, 'VALIDATION_ERROR');
  }

  const demoEmails = {
    organizer: 'clara@northstar.io',
    participant: 'liam@northstar.io',
    admin: 'marcus.admin@giftaway.org'
  };

  const email = demoEmails[role];
  const user = await v1Repository.findUserByEmail(email);
  if (!user) {
    throw new AppError(`No demo user configured for role ${role}`, 404, 'USER_NOT_FOUND');
  }

  const tokens = await cognitoProvider.login({ email, password: 'demo-password' });
  await v1Repository.addLog('INFO', 'Auth Service', `Quick role sign-in for ${user.email} (${role}).`);
  return res.status(200).json(buildSessionResponse(user, tokens));
});

export const getMyProfileV1 = asyncHandler(async (req, res) => {
  return res.status(200).json(req.v1User);
});

export const updateMyProfileV1 = asyncHandler(async (req, res) => {
  const updateSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
    department: z.string().trim().max(100).optional(),
    bio: z.string().max(1000).optional(),
    giftPreferences: z.string().max(1000).optional()
  });

  const updates = parseOrThrow(updateSchema, req.body || {});
  const nextFields = {};
  if (updates.name !== undefined) {
    nextFields.name = updates.name;
    nextFields.avatarInitials = computeInitials(updates.name);
  }
  if (updates.department !== undefined) {
    nextFields.department = updates.department || req.v1User.department;
  }
  if (updates.bio !== undefined) {
    nextFields.bio = updates.bio;
  }
  if (updates.giftPreferences !== undefined) {
    nextFields.giftPreferences = updates.giftPreferences;
  }

  const updatedUser = await v1Repository.updateUser(req.v1User.id, nextFields);

  // Sync participant records across events
  const participations = await v1Repository.listParticipationsForUser(updatedUser);
  for (const p of participations) {
    await v1Repository.putParticipant({
      ...p,
      userId: updatedUser.id,
      name: updatedUser.name,
      department: updatedUser.department || p.department
    });
  }

  return res.status(200).json(sanitizeUser(updatedUser));
});
