import { ChevronLeft, ChevronRight, X, Download, Eraser, PenLine, Save } from 'lucide-react';
import { toast } from '../toast';
import History from './History';
import SigningWorkspace from './SigningWorkspace';
import { Fragment } from 'react';
import { useState, useEffect } from 'react';
import tags from '../api/tags';
import SignaturePicker, { useSignatures, selectedSignature } from './SignaturePicker';
import contracts from '../api/contracts';
import { errorMessage } from '../api/http';
import Ink from './Ink';
export const money = (n) => Number(n).toLocaleString('vi-VN') + ' ₫';
export function Choices({ selected, choose }) {
  const [page, set] = useState(1),
    [data, load] = useState(null);
  useEffect(() => {
    let live = true;
    load(null);
    tags
      .list({ page })
      .then((d) => live && load(d))
      .catch((e) => {
        if (live) {
          toast.error(errorMessage(e));
          load({ error: true });
        }
      });
    return () => {
      live = false;
    };
  }, [page]);
  if (!data) return <p>Đang tải…</p>;
  if (data.error) return null;
  return (
    <>
      <p>Nhãn · tùy chọn</p>
      {!data.total && <small>Chưa có nhãn</small>}
      {data.rows.map((row) => (
        <label className="choice" key={row.id}>
          <input
            type="checkbox"
            checked={selected.includes(row.id)}
            onChange={() =>
              choose(selected.includes(row.id) ? selected.filter((x) => x !== row.id) : [...selected, row.id])
            }
          />
          {row.name}
        </label>
      ))}
      {data.total > 8 && (
        <div>
          <button
            type="button"
            disabled={page === 1}
            onClick={() => set(page - 1)}
            data-icon-only=""
            title="Trang trước"
            aria-label="Trang trước"
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={page * 8 >= data.total}
            onClick={() => set(page + 1)}
            data-icon-only=""
            title="Trang sau"
            aria-label="Trang sau"
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
export default function Editor({ kind, row, run, api, busy, close }) {
  const [name, setName] = useState(row.name || ''),
    [lines, change] = useState(row.strokes || []),
    [selected, choose] = useState(row.tags || []);
  const Workspace = row.view ? SigningWorkspace : Fragment;
  const parties = row.parties || [null];
  const [choices, pick] = useState([]);
  const contract = kind === 'contracts',
    sign = row.view && row.status === 'processing';
  const options = useSignatures(sign);
  const samples = parties.map((_, i) => {
    const sample = selectedSignature(options, choices[i]);
    return sample?.id ?? sample;
  });
  function submit(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    run(
      async () => {
        if (sign) return contracts.sign(row.id, samples);
        let data = { name };
        if (kind === 'customers') Object.assign(data, Object.fromEntries(fields));
        if (kind === 'signatures') data.strokes = lines;
        if (contract) data.tags = selected;
        await api.save(row.id, data);
      },
      sign ? 'Đã ký tất cả PDF' : 'Đã lưu thành công',
      sign ? { ...row, status: 'completed' } : null,
    );
  }
  return (
    <div className={row.view ? 'contract-content' : 'overlay'}>
      <Workspace {...(row.view ? { row } : {})}>
        <form className={row.view ? 'contract-document' : 'card dialog'} onSubmit={submit}>
          <fieldset disabled={busy}>
            <div className="bar">
              <h2>
                {row.view
                  ? row.name
                  : row.id
                    ? 'Chỉnh sửa'
                    : kind === 'customers'
                      ? 'Thêm khách hàng'
                      : 'Tạo mới'}
              </h2>
              {!row.view && (
                <button type="button" onClick={close} data-icon-only="" title="Đóng" aria-label="Đóng">
                  <X size={17} aria-hidden="true" />
                </button>
              )}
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
                    <div className="grow">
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
                        <Download size={17} aria-hidden="true" />
                        {v === 'signed' ? 'Đã ký' : 'Bản gốc'}
                      </button>
                    ))}
                  </div>
                ))}

                {sign && (
                  <>
                    {parties.map((p, i) => (
                      <section key={i} id={i === 0 ? 'signature-pad' : undefined} tabIndex={-1}>
                        {p && (
                          <h3>
                            {p.name} · {p.signer}
                          </h3>
                        )}
                        <SignaturePicker
                          options={options}
                          choice={choices[i]}
                          onChange={(update) =>
                            pick((old) => {
                              const next = [...old];
                              next[i] = typeof update === 'function' ? update(old[i]) : update;
                              return next;
                            })
                          }
                        />
                      </section>
                    ))}
                    <p>
                      {row.parties
                        ? 'Chữ ký của bạn sẽ được đặt tại các vị trí đã chọn.'
                        : 'Chữ ký sẽ nằm ở góc dưới bên phải trang cuối.'}{' '}
                      Sau khi ký không thể sửa hoặc xóa.
                    </p>
                  </>
                )}
              </>
            ) : (
              <>
                <label>
                  {kind === 'customers' ? 'Tên khách hàng / tổ chức' : 'Tên'}
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength={contract ? 120 : kind === 'customers' ? 100 : 80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                {kind === 'customers' && (
                  <>
                    <label>
                      Người đại diện ký
                      <input name="signer" required maxLength={100} defaultValue={row.signer} />
                    </label>
                    <label>
                      Email nhận lời mời ký
                      <input required name="email" type="email" maxLength={255} defaultValue={row.email} />
                    </label>
                    <label>
                      Số điện thoại (tùy chọn)
                      <input name="phone" type="tel" maxLength={25} defaultValue={row.phone} />
                    </label>
                  </>
                )}
                {kind === 'signatures' && (
                  <>
                    <p>Vẽ bằng chuột hoặc chạm tay</p>
                    <Ink lines={lines} change={change} />
                    <button type="button" onClick={() => change([])}>
                      <Eraser size={17} aria-hidden="true" />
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

            {row.view && <History row={row} />}
            {sign && (
              <label>
                <input type="checkbox" required /> Tôi đã đọc và đồng ý với nội dung hợp đồng.
              </label>
            )}
            {(!row.view || sign) && (
              <button
                className="primary"
                disabled={sign ? parties.some((_, i) => !samples[i]) : kind === 'signatures' && !lines.length}
              >
                {sign ? <PenLine size={17} aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
                {busy ? 'Đang xử lý…' : sign ? 'Xác nhận ký' : contract && !row.id ? 'Xác nhận tạo' : 'Lưu'}
              </button>
            )}
          </fieldset>
        </form>
      </Workspace>
    </div>
  );
}
