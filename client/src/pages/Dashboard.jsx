import { useEffect, useState } from 'react';
import contracts from '../api/contracts';
import { useNavigate, useLocation } from 'react-router-dom';
import signatures from '../api/signatures';
import tags from '../api/tags';
import { errorMessage } from '../api/http';
import Editor, { money } from '../components/Editor';
import Ink from '../components/Ink';
const labels = {
  draft: 'Nháp',
  processing: 'Đang xử lý',
  rejected: 'Đã từ chối',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};
export default function Dashboard({ kind }) {
  const navigate = useNavigate(),
    location = useLocation();
  const api = { contracts, signatures, tags }[kind],
    title = { contracts: 'Hợp đồng', signatures: 'Chữ ký', tags: 'Nhãn', admin: 'Toàn hệ thống' }[kind];
  const [params, set] = useState({ page: 1, q: '', sort: 'new' }),
    [data, load] = useState(null),
    [row, edit] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [notice, tell] = useState(location.state?.notice || '');
  const admin = !api,
    doc = api === contracts;
  useEffect(() => {
    let live = true;
    load(null);
    fail('');
    Promise.all([api?.list(params), (doc || admin) && contracts.stats(admin)])
      .then(([list, stats]) => {
        if (live) load({ ...list, stats });
      })
      .catch((e) => live && fail(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [params]);
  async function run(task, msg) {
    if (busy) return;
    wait(true);
    fail('');
    tell('');
    try {
      await task();
      if (msg) {
        tell(msg);
        edit(null);
        set({ ...params, page: 1 });
      }
    } catch (e) {
      fail(errorMessage(e));
    } finally {
      wait(false);
    }
  }
  const stats = data?.stats;
  return (
    <>
      <div className="bar">
        <div>
          <small>INKFLOW / {admin ? 'QUẢN TRỊ' : 'CÁ NHÂN'}</small>
          <h1>{title}</h1>
        </div>
        {api && (
          <button
            className="primary"
            disabled={!data || busy}
            onClick={() => {
              fail('');
              if (doc) return navigate('/contracts/new');
              edit({});
            }}
          >
            ＋ Tạo {title.toLowerCase()}
          </button>
        )}
      </div>
      {stats && (
        <div className="stats">
          {[
            ...Object.entries(labels).map(([key, label]) => [label, stats[key]]),
            ['Phí tích lũy', money(stats.fees)],
          ].map(([label, n]) => (
            <section key={label}>
              {label}
              <b>{n}</b>
            </section>
          ))}
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && !row && (
        <p className="error">
          {error} <button onClick={() => set({ ...params })}>Thử lại</button>
        </p>
      )}
      {api && (
        <div className="card">
          <div className="bar">
            <input
              type="search"
              placeholder="Tìm theo tên…"
              maxLength={120}
              value={params.q}
              onChange={(e) => set({ ...params, page: 1, q: e.target.value })}
            />
            {doc && (
              <select
                aria-label="Trạng thái"
                value={params.status || ''}
                onChange={(e) => set({ ...params, page: 1, status: e.target.value || undefined })}
              >
                <option value="">Tất cả trạng thái</option>
                {Object.entries(labels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            )}
            <select
              value={params.sort}
              onChange={(e) => set({ ...params, page: 1, sort: e.target.value })}
            >
              <option value="new">Mới nhất</option>
              <option value="old">Cũ nhất</option>
              <option value="name">Tên A–Z</option>
            </select>
          </div>
          {!data?.total && data && <p>Chưa có {title.toLowerCase()} phù hợp.</p>}
          {data?.rows.map((r) => (
            <div className="line" key={r.id}>
              <div className="grow">
                <strong>{r.name || 'Bản nháp chưa đặt tên'}</strong>
                {r.code && (
                  <small>
                    {r.code} · {r.contract_type}
                  </small>
                )}
                <small>{new Date(r.created_at).toLocaleDateString('vi-VN')}</small>
              </div>
              {r.strokes && <Ink lines={r.strokes} />}
              {doc && (
                <>
                  <span className={r.status === 'completed' ? 'done' : r.status}>
                    {labels[r.status]}
                  </span>
                  {r.status !== 'draft' && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => edit({ ...(await api.get(r.id)), view: true, tags: [] }))
                      }
                    >
                      {r.status === 'processing' ? 'Xem và ký' : 'Tải PDF'}
                    </button>
                  )}
                  {r.status === 'processing' && (
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() =>
                        confirm('Hủy hợp đồng này? Không thể ký lại và phí đã ghi nhận vẫn được giữ.') &&
                        run(() => contracts.transition(r.id, 'cancelled'), 'Đã hủy hợp đồng')
                      }
                    >
                      Hủy
                    </button>
                  )}
                </>
              )}
              {(!doc || ['draft', 'processing'].includes(r.status)) && (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      doc
                        ? navigate('/contracts/' + r.id + '/edit')
                        : run(async () => edit(await api.get(r.id)))
                    }
                  >
                    Sửa
                  </button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() =>
                      confirm(
                        'Xóa ' +
                          (r.name || 'bản nháp') +
                          '?' +
                          (doc && r.status !== 'draft' ? ' Phí đã ghi nhận vẫn được giữ.' : ''),
                      ) && run(() => api.remove(r.id), 'Đã xóa')
                    }
                  >
                    Xóa
                  </button>
                </>
              )}
            </div>
          ))}
          {data && (
            <footer>
              {data.total} kết quả · Trang {params.page}{' '}
              <button
                disabled={params.page === 1 || busy}
                onClick={() => set({ ...params, page: params.page - 1 })}
              >
                ←
              </button>
              <button
                disabled={params.page * 8 >= data.total || busy}
                onClick={() => set({ ...params, page: params.page + 1 })}
              >
                →
              </button>
            </footer>
          )}
        </div>
      )}
      {!data && !error && <p>Đang tải…</p>}
      {row && (
        <Editor
          {...{ kind, row, price: stats?.price, run, busy, error, api }}
          close={() => {
            edit(null);
            fail('');
          }}
        />
      )}
    </>
  );
}
