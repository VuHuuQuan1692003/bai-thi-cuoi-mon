import { routes } from '../shared.js';
import c from './tags.controller.js';
import repo from './tags.repository.js';
import { body } from './tags.schema.js';
export default routes(c, repo, body);
