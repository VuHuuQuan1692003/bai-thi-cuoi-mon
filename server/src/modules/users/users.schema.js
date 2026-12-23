import { z } from 'zod';
import { filters } from '../shared.js';
import { registerSchema } from '../auth/auth.schema.js';
const role = z.enum(['admin', 'user']);
export const list = filters.extend({ role: role.optional() });
export const change = z.union([z.object({ role }).strict(), z.object({ locked: z.boolean() }).strict()]);
export const profile = registerSchema
  .pick({ name: true })
  .extend({
    phone: z.string().trim().max(24),
    company: z.string().trim().max(150),
    tax_code: z.string().trim().max(32),
    position: z.string().trim().max(100),
  })
  .strict();
export const password = z
  .object({
    current: z.string().min(1).max(72),
    password: registerSchema.shape.password.refine(
      (v) => Buffer.byteLength(v) <= 72,
      'Mật khẩu tối đa 72 byte',
    ),
  })
  .strict();
