import { z } from 'zod';
import { id } from '../shared.js';
export const filters = z
  .object({
    page: id.max(100000).default(1),
    unread: z.enum(['0', '1']).default('0'),
    limit: id.max(25).default(10),
  })
  .strict();
export const batch = z.object({ through: id }).strict();
