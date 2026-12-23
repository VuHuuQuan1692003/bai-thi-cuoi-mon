import multer from 'multer';
import { routes, params } from '../shared.js';
import { requireRole, requireOwner } from '../../middlewares/access.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler as wrap } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import c from './contracts.controller.js';
import repo from './contracts.repository.js';
import { body, create, update, sign, file, listSchema, extension, transition } from './contracts.schema.js';
const upload = multer({
  limits: { files: 5, fileSize: 5 * 1024 * 1024, fields: 56, fieldSize: 32768 },
}).array('files', 5);
const receive = (r, res, next) =>
  upload(r, res, (e) => next(e ? new AppError(400, 'UPLOAD', 'Tối đa 5 PDF, 5 MB mỗi file') : undefined));
const router = routes(
  c,
  repo,
  body,
  [receive, validate({ body: create })],
  [
    receive,
    (r, res, next) => validate({ body: r.is('multipart/form-data') ? update : body.strict() })(r, res, next),
  ],
  listSchema,
);
router.post('/:id/copy', validate({ params }), requireOwner(repo), wrap(c.copy));
router.patch(
  '/:id/deadline',
  validate({ params }),
  requireOwner(repo),
  validate({ body: extension }),
  wrap(c.extend),
);
router.patch(
  '/:id/status',
  validate({ params }),
  requireOwner(repo),
  validate({ body: transition }),
  wrap(c.transition),
);
router.get('/stats/me', wrap(c.stats(false)));
router.get('/stats/all', requireRole('admin'), wrap(c.stats(true)));
router.get('/:id/files/:doc/:version', validate({ params: file }), wrap(c.download));
router.post('/:id/sign', validate({ params }), requireOwner(repo), validate({ body: sign }), wrap(c.sign));
export default router;
