import { asyncHandler } from '../../utils/asyncHandler.js';
import { pool } from '../../config/db.js';
import { event } from './lifecycle.js';
import { controller } from '../shared.js';
import s, { price } from './contracts.service.js';
export default {
  ...controller(s),
  get: asyncHandler(async (r, res) => {
    const row = await s.find(r.user.id, r.params.id);
    await event(pool, row.id, r.user.id, 'opened');
    res.json(row);
  }),
  extend: async (r, res) => {
    await s.extend(r.user.id, r.params.id, r.body.deadline);
    res.sendStatus(204);
  },
  copy: async (r, res) => res.status(201).json(await s.copy(r.user.id, r.params.id)),
  transition: async (r, res) => {
    await s.transition(r.user.id, r.params.id, r.body.status, r.body.reason);
    res.sendStatus(204);
  },
  stats: (global) => async (r, res) => res.json({ ...(await s.stats(global ? null : r.user.id)), price }),
  download: async (r, res) =>
    res
      .set('Cache-Control', 'no-store')
      .attachment('contract.pdf')
      .send(await s.download(r.user.id, r.params)),
  sign: async (r, res) => {
    await s.sign(r.user.id, r.params.id, r.body.signatures);
    res.sendStatus(204);
  },
};
