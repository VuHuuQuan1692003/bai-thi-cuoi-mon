import { repository, missing } from '../shared.js';
import { query, execute } from '../../config/db.js';

const base = repository('signatures');
const ordered =
  ' FROM signatures s LEFT JOIN signature_defaults d ON d.user_id=s.user_id AND d.signature_id=s.id WHERE s.user_id=? ORDER BY d.signature_id IS NULL,s.id';
export default {
  ...base,
  async list(uid, filters) {
    const list = await base.list(uid, filters);
    const [first] = await query('SELECT s.id' + ordered + ' LIMIT 1', [uid]);
    return { ...list, defaultId: first?.id ?? null };
  },
  choices(uid) {
    return query('SELECT s.id,s.name,s.strokes' + ordered, [uid]);
  },
  async setDefault(uid, id) {
    if (!(await base.find(uid, id))) throw missing();
    await execute(
      'INSERT INTO signature_defaults(user_id,signature_id) VALUES(?,?) ON DUPLICATE KEY UPDATE signature_id=?',
      [uid, id, id],
    );
  },
};
