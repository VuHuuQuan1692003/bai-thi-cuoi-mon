import { routes } from '../shared.js';
import c from './signatures.controller.js';
import repo from './signatures.repository.js';
import { body } from './signatures.schema.js';
export default routes(c, repo, body);
