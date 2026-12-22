import { validate } from '../../middlewares/validate.js';
import { asyncHandler as wrap } from '../../utils/asyncHandler.js';
import { routes, params } from '../shared.js';
import c from './signatures.controller.js';
import repo from './signatures.repository.js';
import { body } from './signatures.schema.js';
const router = routes(c, repo, body);
router.get(
  '/choices/all',
  wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await repo.choices(req.user.id));
  }),
);
router.put(
  '/:id/default',
  validate({ params }),
  wrap(async (req, res) => {
    await repo.setDefault(req.user.id, req.params.id);
    res.sendStatus(204);
  }),
);
export default router;
