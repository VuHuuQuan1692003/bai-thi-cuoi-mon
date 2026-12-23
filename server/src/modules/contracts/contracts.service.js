import { dispatch, mailer } from '../invitations.js';
import { query } from '../../config/db.js';
import { PDFDocument, rgb } from 'pdf-lib';
import { AppError } from '../../utils/AppError.js';
import { service } from '../shared.js';
import repo from './contracts.repository.js';
export const price = 5000;
async function parse(bytes) {
  try {
    if (bytes.subarray(0, 5).toString() !== '%PDF-') throw Error();
    const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true });
    if (!pdf.getPageCount()) throw Error();
    return pdf;
  } catch {
    throw new AppError(400, 'PDF', 'PDF lỗi, trống hoặc có mật khẩu');
  }
}
const invalid = () => new AppError(400, 'LAYOUT', 'Kiểm tra trang, vị trí chân ký và các bên ký trên PDF');
function geometry(page, field) {
  if (!page) throw invalid();
  const crop = page.getCropBox(),
    media = page.getMediaBox();
  const left = Math.max(crop.x, media.x),
    bottom = Math.max(crop.y, media.y);
  const w = Math.min(crop.x + crop.width, media.x + media.width) - left;
  const h = Math.min(crop.y + crop.height, media.y + media.height) - bottom;
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  if (w <= 0 || h <= 0 || rot % 90) throw invalid();
  const [width, height] = rot % 180 ? [h, w] : [w, h];
  const scale = Math.min((width * 0.24) / 360, (height * 0.24) / 120);
  const x = field ? field.x * width : width - 390 * scale;
  const y = field ? field.y * height : height - 150 * scale;
  if (x < 0 || y < 0 || x + 360 * scale > width + 0.001 || y + 120 * scale > height + 0.001) throw invalid();
  function point([a, b]) {
    const u = x + a * scale,
      v = y + b * scale;
    const [dx, dy] = { 0: [u, h - v], 90: [v, u], 180: [w - u, v], 270: [w - v, h - u] }[rot];
    return { x: left + dx, y: bottom + dy };
  }
  return { point, scale };
}
export async function draw(bytes, samples, fields) {
  const pdf = await parse(bytes);
  const pages = pdf.getPages();
  for (const field of fields ?? [null]) {
    const page = field ? pages[field.page - 1] : pages.at(-1);
    const { point, scale } = geometry(page, field);
    const lines = samples[field?.party ?? 0];
    for (const line of lines)
      for (let i = 1; i < line.length; i++)
        page.drawLine({
          start: point(line[i - 1]),
          end: point(line[i]),
          thickness: 3 * scale,
          color: rgb(0.09, 0.22, 0.57),
        });
  }
  return Buffer.from(await pdf.save());
}
const base = service(repo);
export default {
  ...base,
  async save(uid, data, id, files) {
    if (!id || data.originalIds) {
      const draft = data.status === 'draft';
      for (const party of data.parties ?? []) {
        if (!party.source) {
          if (!draft)
            throw new AppError(
              400,
              'PARTNER',
              'Hãy chọn tài khoản hoặc khách hàng cho từng bên trước khi gửi.',
            );
          continue;
        }
        const { type, id: partnerId } = party.source;
        const [partner] =
          type === 'customer'
            ? await query('SELECT name,signer FROM customers WHERE id=? AND user_id=?', [partnerId, uid])
            : await query('SELECT name,name AS signer FROM users WHERE id=?', [partnerId]);
        if (!partner || partner.name !== party.name || partner.signer !== party.signer)
          throw new AppError(409, 'PARTNER', 'Thông tin bên ký đã thay đổi. Hãy chọn lại đối tác.');
      }
      files ??= [];
      if (!draft && !files.length) throw new AppError(400, 'FILES', 'Hãy chọn 1–5 PDF');
      if (
        data.parties &&
        (data.placements.some((m) => m.file >= files.length || m.party >= data.parties.length) ||
          (!draft && data.parties.some((_, i) => !data.placements.some((m) => m.party === i))))
      )
        throw invalid();
      for (const [i, f] of files.entries()) {
        f.name = Buffer.from(f.originalname, 'latin1').toString('utf8');
        if (!/\.pdf$/i.test(f.name) || f.name.length > 255)
          throw new AppError(400, 'NAME', 'Tên PDF không hợp lệ');
        const pdf = await parse(f.buffer);
        if (data.parties) {
          f.placements = data.placements.filter((m) => m.file === i).map(({ file, ...m }) => m);
          if (!draft && !f.placements.length) throw invalid();
          const pages = pdf.getPages();
          for (const mark of f.placements) geometry(pages[mark.page - 1], mark);
        }
      }
    }
    const result = await base.save(uid, data, id, files, price);
    if (result.shared && mailer.ready()) {
      try {
        result.delivery = await dispatch(uid, result.id);
      } catch {
        result.delivery = { failed: true };
      }
    }
    return result;
  },
  sign: (uid, id, signature) => repo.sign(uid, id, signature, draw),
};
