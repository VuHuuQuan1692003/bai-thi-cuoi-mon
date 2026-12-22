import { body as signatureBody } from '../signatures/signatures.schema.js';
import { z } from 'zod';
import { id, filters } from '../shared.js';
export const listSchema = filters.extend({
  status: z.enum(['draft', 'processing', 'rejected', 'completed', 'cancelled']).optional(),
});
export const transition = z.object({ status: z.enum(['rejected', 'cancelled']) }).strict();
export const body = z.object({
  name: z.string().trim().min(1).max(120),
  tags: z
    .array(id)
    .max(50)
    .default([])
    .transform((a) => [...new Set(a)]),
});
const text = z.string().trim().min(1, 'Hãy điền đầy đủ thông tin bên ký').max(100);
const json = (schema) =>
  z
    .string()
    .transform((value, ctx) => {
      try {
        return JSON.parse(value);
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Dữ liệu chân ký không hợp lệ' });
        return z.NEVER;
      }
    })
    .pipe(schema);
const index = z.number().int().nonnegative();
function form(draft) {
  const field = draft ? z.string().trim().max(100) : text;
  return body.extend({
    status: draft ? z.literal('draft') : z.literal('processing'),
    name: draft ? z.string().trim().max(120).default('') : body.shape.name,
    code: field.max(64).transform((v) => v || null),
    contractType: field.max(80),
    parties: json(
      z
        .array(
          z.object({
            name: field,
            signer: field,
            source: z.object({ type: z.enum(['customer', 'user']), id }).optional(),
          }),
        )
        .min(1)
        .max(12),
    ),
    placements: json(
      z
        .array(
          z.object({
            file: index,
            party: index,
            page: index.min(1),
            x: z.number().min(0).max(1),
            y: z.number().min(0).max(1),
          }),
        )
        .min(draft ? 0 : 1)
        .max(200),
    ),
    requestId: z.string().uuid(),
    tags: z.preprocess((v) => (v == null ? [] : [v].flat()), body.shape.tags),
  });
}
const byStatus = (factory) =>
  z.preprocess(
    (v) => ({ ...v, status: v?.status ?? 'processing' }),
    z.discriminatedUnion('status', [factory(false), factory(true)]),
  );
export const create = byStatus(form);
export const update = byStatus((draft) =>
  form(draft)
    .omit({ requestId: true })
    .extend({ originalIds: json(z.array(id).max(5)) }),
);
export const sign = z.union([
  z.object({
    signatures: z
      .array(z.union([signatureBody.pick({ strokes: true }), id]))
      .min(1)
      .max(12),
  }),
  z.object({ signature: id }).transform(({ signature }) => ({ signatures: [signature] })),
]);
export const file = z.object({ id, doc: id, version: z.enum(['original', 'signed']) });
