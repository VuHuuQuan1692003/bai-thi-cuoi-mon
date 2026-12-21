import { authService } from './auth.service.js';

export const authController = {
  async register(req, res) {
    res.status(201).json(await authService.register(req.body));
  },
  async login(req, res) {
    res.json(await authService.login(req.body));
  },
  async me(req, res) {
    res.json({ user: await authService.me(req.user.id) });
  },
};
