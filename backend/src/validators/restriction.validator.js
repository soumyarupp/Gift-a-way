import { z } from 'zod';

export const createRestrictionSchema = z.object({
  body: z.object({
    cannotDrawUserId: z.string().trim().min(1, 'cannotDrawUserId is required')
  })
});
