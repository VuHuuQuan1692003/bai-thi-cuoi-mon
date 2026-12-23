import * as service from './notifications.service.js';
export async function list(req, res) {
  res.set('Cache-Control', 'no-store').json(await service.list(req.user.id, req.validatedQuery));
}
export async function read(req, res) {
  await service.read(req.user.id, req.params.id);
  res.sendStatus(204);
}
export async function readAll(req, res) {
  await service.readAll(req.user.id, req.body.through);
  res.sendStatus(204);
}
