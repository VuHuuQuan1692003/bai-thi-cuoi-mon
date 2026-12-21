import { controller } from '../shared.js';
import s, { price } from './contracts.service.js';
export default {
  ...controller(s),
  transition: async (r, res) => {
    await s.transition(r.user.id, r.params.id, r.body.status);
    res.sendStatus(204);
  },
  stats: (global) => async (r, res) =>
    res.json({ ...(await s.stats(global ? null : r.user.id)), price }),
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
