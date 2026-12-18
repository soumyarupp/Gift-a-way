import { z } from 'zod';

export const updateParticipantSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      city: z.string().trim().max(100).optional()
    })
    .refine((data) => data.name !== undefined || data.city !== undefined, {
      message: 'At least one field (name or city) must be provided'
    })
});
