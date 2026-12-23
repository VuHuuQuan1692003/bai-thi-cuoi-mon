import s from './users.service.js';
export default {
  list: async (r, res) => res.json(await s.list(r.validatedQuery)),
  manage: async (r, res) => {
    await s.manage(r.user.id, r.params.id, r.body);
    res.sendStatus(204);
  },
  profile: async (r, res) => {
    await s.profile(r.user.id, r.body);
    res.sendStatus(204);
  },
  password: async (r, res) => {
    await s.password(r.user.id, r.body);
    res.sendStatus(204);
  },
};
