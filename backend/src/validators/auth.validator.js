import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email address is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    city: z.string().trim().max(100).optional().default('')
  })
});

export const verifyEmailSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required'),
    code: z.string().trim().min(4, 'Verification code is required').max(12)
  })
});

export const resendVerificationSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required')
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required'),
    password: z.string().min(1, 'Password is required')
  })
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
    email: z.string().trim().email().optional()
  })
});

export const updateUserSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      city: z.string().trim().max(100).optional()
    })
    .refine((data) => data.name !== undefined || data.city !== undefined, {
      message: 'At least one field (name or city) must be provided'
    })
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required')
  })
});

export const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required'),
    code: z.string().trim().min(4, 'Verification code is required').max(12),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
  })
});
