import { z } from 'zod';

export const reassignSchema = z.object({
  body: z
    .object({
      dropoutUserId: z.string().trim().min(1).optional(),
      forceReassign: z.boolean().optional().default(true)
    })
    .optional()
    .default({ forceReassign: true })
});
