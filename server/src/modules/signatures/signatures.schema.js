import { z } from 'zod';
import { name } from '../shared.js';
export const body = z.object({
  name,
  strokes: z
    .array(z.array(z.tuple([z.number().min(0).max(360), z.number().min(0).max(120)])).min(2))
    .min(1)
    .max(100)
    .refine((lines) => lines.flat().length <= 6000, 'Chữ ký quá dài'),
});
