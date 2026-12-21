import { useState, useEffect } from 'react';
import tags from '../api/tags';
import signatures from '../api/signatures';
import contracts from '../api/contracts';
import { errorMessage } from '../api/http';
import Ink from './Ink';
export const money = (n) => Number(n).toLocaleString('vi-VN') + ' ₫';
export function Choices({ sign, selected, choose }) {
  const [page, set] = useState(1),
    [data, load] = useState(null);
  useEffect(() => {
    let live = true;
    load(null);
    (sign ? signatures : tags)
      .list({ page })
      .then((d) => live && load(d))
      .catch((e) => live && load({ error: errorMessage(e) }));
    return () => {
      live = false;
    };
  }, [page, sign]);
  if (!data) return <p>Đang tải…</p>;
  if (data.error) return <p className="error">{data.error}</p>;
  return (
    <>
      <p>{sign ? 'Chọn chữ ký' : 'Nhãn · tùy chọn'}</p>
      {!data.total && <small>{sign ? 'Hãy tạo mẫu trong mục Chữ ký trước.' : 'Chưa có nhãn'}</small>}
      {data.rows.map((row) => (
        <label className="choice" key={row.id}>
          <input
            type={sign ? 'radio' : 'checkbox'}
            checked={selected.includes(row.id)}
            onChange={() =>
              choose(
                sign
                  ? [row.id]
                  : selected.includes(row.id)
                    ? selected.filter((x) => x !== row.id)
                    : [...selected, row.id],
              )
            }
          />
          {row.name}
          {sign && <Ink lines={row.strokes} />}
        </label>
      ))}
      {data.total > 8 && (
        <div>
          <button type="button" disabled={page === 1} onClick={() => set(page - 1)}>
            Trước
          </button>
          <button type="button" disabled={page * 8 >= data.total} onClick={() => set(page + 1)}>
            Sau
          </button>
        </div>
      )}
    </>
  );
}
export default function Editor({ kind, row, run, api, busy, close, error }) {
  const [name, setName] = useState(row.name || ''),
    [lines, change] = useState(row.strokes || []),
    [selected, choose] = useState(row.tags || []);
  const parties = row.parties || [null];
  const [samples, pick] = useState([]);
  const contract = kind === 'contracts',
    sign = row.view && row.status === 'processing';
  function submit(e) {
    e.preventDefault();
    run(
      async () => {
        if (sign) return contracts.sign(row.id, samples);
        let data = { name };
        if (kind === 'signatures') data.strokes = lines;
        if (contract) data.tags = selected;
        await api.save(row.id, data);
      },
      sign ? 'Đã ký tất cả PDF' : 'Đã lưu thành công',
    );
  }
  return (
    <div className="overlay">
      <form className="card dialog" onSubmit={submit}>
        <fieldset disabled={busy}>
          <div className="bar">
            <h2>{row.view ? row.name : row.id ? 'Chỉnh sửa' : 'Tạo mới'}</h2>
            <button type="button" onClick={close}>
              Đóng
            </button>
          </div>
          {row.view ? (
            <>
              <p>
                {row.files.length} PDF · {money(row.files.length * row.unit_price)}
              </p>
              {row.code && (
                <p>
                  {row.code} · {row.contract_type}
                </p>
              )}
              {row.files.map((f) => (
                <div className="line" key={f.id}>
                  <div>
                    {f.name}
                    {f.placements?.map((m, i) => (
                      <small key={i}>
                        Trang {m.page} · {row.parties[m.party].signer}
                      </small>
                    ))}
                  </div>
                  {(row.status === 'completed' ? ['original', 'signed'] : ['original']).map((v) => (
                    <button
                      type="button"
                      key={v}
                      onClick={() => run(() => contracts.download(row.id, f, v))}
                    >
                      ↓ {v === 'signed' ? 'Đã ký' : 'Bản gốc'}
                    </button>
                  ))}
                </div>
              ))}
              {sign && (
                <>
                  {parties.map((p, i) => (
                    <section key={i}>
                      {p && (
                        <h3>
                          {p.name} · {p.signer}
                        </h3>
                      )}
                      <Choices
                        sign
                        selected={[samples[i]]}
                        choose={([id]) =>
                          pick((old) => {
                            const next = [...old];
                            next[i] = id;
                            return next;
                          })
                        }
                      />
                    </section>
                  ))}
                  <p>
                    {row.parties
                      ? 'Mô phỏng ký từng bên bằng mẫu của bạn tại các vị trí đã đặt. Không gửi yêu cầu đến người ký.'
                      : 'Chữ ký sẽ nằm ở góc dưới bên phải trang cuối.'}{' '}
                    Sau khi ký không thể sửa hoặc xóa.
                  </p>
                </>
              )}
            </>
          ) : (
            <>
              <label>
                Tên
                <input
                  required
                  pattern=".*\S.*"
                  maxLength={contract ? 120 : 80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {kind === 'signatures' && (
                <>
                  <p>Vẽ bằng chuột hoặc chạm tay</p>
                  <Ink lines={lines} change={change} />
                  <button type="button" onClick={() => change([])}>
                    Vẽ lại
                  </button>
                </>
              )}
              {contract && (
                <>
                  <Choices selected={selected} choose={choose} />
                </>
              )}
            </>
          )}
          {sign && (
            <button
              type="button"
              className="danger"
              onClick={() =>
                confirm('Từ chối ký hợp đồng? Thao tác này không thể hoàn tác.') &&
                run(() => contracts.transition(row.id, 'rejected'), 'Đã từ chối hợp đồng')
              }
            >
              Từ chối ký
            </button>
          )}
          {error && <p className="error">{error}</p>}
          {(!row.view || sign) && (
            <button
              className="primary"
              disabled={
                sign ? parties.some((_, i) => !samples[i]) : kind === 'signatures' && !lines.length
              }
            >
              {busy
                ? 'Đang xử lý…'
                : sign
                  ? 'Xác nhận ký'
                  : contract && !row.id
                    ? 'Xác nhận tạo'
                    : 'Lưu'}
            </button>
          )}
        </fieldset>
      </form>
    </div>
  );
}
