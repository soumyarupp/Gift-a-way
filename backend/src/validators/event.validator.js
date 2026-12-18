import { z } from 'zod';

export const createEventSchema = z.object({
  body: z
    .object({
      eventName: z.string().trim().min(3, 'Event name must be at least 3 characters').max(120),
      description: z.string().trim().max(1000).optional().default(''),
      budgetMin: z.number().min(0, 'budgetMin must be non-negative'),
      budgetMax: z.number().min(0, 'budgetMax must be non-negative'),
      exchangeDate: z.string().trim().min(8, 'exchangeDate is required'),
      joinDeadline: z.string().trim().min(8, 'joinDeadline is required'),
      allowReassignmentAfterDraw: z.boolean().optional().default(true)
    })
    .refine((data) => data.budgetMin <= data.budgetMax, {
      message: 'budgetMin must be less than or equal to budgetMax',
      path: ['budgetMin']
    })
});

export const updateEventSchema = z.object({
  body: z
    .object({
      eventName: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().max(1000).optional(),
      budgetMin: z.number().min(0).optional(),
      budgetMax: z.number().min(0).optional(),
      exchangeDate: z.string().trim().min(8).optional(),
      joinDeadline: z.string().trim().min(8).optional(),
      allowReassignmentAfterDraw: z.boolean().optional(),
      drawFrozen: z.boolean().optional()
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one updatable field is required'
    })
});

export const joinEventSchema = z.object({
  body: z
    .object({
      inviteCode: z.string().trim().min(4).max(32).optional()
    })
    .optional()
    .default({})
});

export const joinByCodeSchema = z.object({
  body: z.object({
    inviteCode: z.string().trim().min(4, 'inviteCode is required').max(32)
  })
});

export const inviteEmailsSchema = z.object({
  body: z.object({
    emails: z.array(z.string().trim().email()).min(1, 'Provide at least one email').max(50)
  })
});
