import { z } from 'zod';

const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);

export const addWishlistItemSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, 'Item title must be at least 2 characters').max(150),
    description: z.string().trim().max(500).optional().default(''),
    productUrl: z
      .string()
      .trim()
      .url('productUrl must be a valid URL')
      .optional()
      .or(z.literal(''))
      .default(''),
    priority: priorityEnum.optional().default('MEDIUM')
  })
});

export const updateWishlistItemSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(2).max(150).optional(),
      description: z.string().trim().max(500).optional(),
      productUrl: z.string().trim().url('productUrl must be a valid URL').optional().or(z.literal('')),
      priority: priorityEnum.optional()
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one wishlist item field must be provided'
    })
});
