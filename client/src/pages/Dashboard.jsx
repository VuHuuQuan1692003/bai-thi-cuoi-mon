import Accounts from '../components/Accounts';
import customers from '../api/customers';
import { useEffect, useState } from 'react';
import contracts from '../api/contracts';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import signatures from '../api/signatures';
import tags from '../api/tags';
import http, { errorMessage } from '../api/http';
import Editor, { money } from '../components/Editor';
import Ink from '../components/Ink';
const inbox = { list: async (params) => (await http.get('/signing', { params })).data };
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
  const received = kind === 'invited';
  const api = { invited: inbox, contracts, signatures, tags, customers }[kind],
    title = {
      customers: 'Khách hàng',
      contracts: 'Hợp đồng',
      invited: 'Hợp đồng',
      signatures: 'Chữ ký',
      tags: 'Nhãn',
      admin: 'Toàn hệ thống',
    }[kind];
  const [params, set] = useState({ page: 1, q: '', sort: 'new' }),
    [data, load] = useState(null),
    [row, edit] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [notice, tell] = useState(location.state?.notice || '');
  const [invited, setInvited] = useState(null);
  useEffect(() => {
    const { id, invite } = location.state || {};
    if (!id || !invite) return;
    let live = true;
    http
      .get('/signing/' + id, { headers: { 'X-Invite': invite } })
      .then(({ data }) => {
        if (live && data.parties.some((p) => p.mine))
          setInvited({ name: data.name, path: '/sign/' + id + '#' + invite });
      })
      .catch(() => {
        if (live) setInvited(null);
      });
    return () => {
      live = false;
    };
  }, [location.state]);
  const admin = !api,
    doc = api === contracts || received;
  useEffect(() => {
    let live = true;
    load(null);
    fail('');
    Promise.all([api?.list(params), (api === contracts || admin) && contracts.stats(admin)])
      .then(([list, stats]) => {
        if (live) load({ ...list, stats });
      })
      .catch((e) => live && fail(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [params]);
  async function run(task, msg, nextRow = null) {
    if (busy) return;
    wait(true);
    fail('');
    tell('');
    try {
      await task();
      if (msg) {
        tell(msg);
        edit(nextRow);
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
            ＋ {kind === 'customers' ? 'Thêm' : 'Tạo'} {title.toLowerCase()}
          </button>
        )}
      </div>
      {doc && (
        <div className="contract-tabs">
          <NavLink end to="/">
            Hợp đồng của tôi
          </NavLink>
          <NavLink to="/invited">Hợp đồng được mời ký</NavLink>
        </div>
      )}
      {invited && (
        <div className="card bar">
          <strong>Lời mời ký · {invited.name}</strong>
          <button className="primary" onClick={() => navigate(invited.path)}>
            Mở hợp đồng
          </button>
        </div>
      )}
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
      {admin && <Accounts />}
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
                {Object.entries(labels)
                  .filter(([key]) => !received || ['processing', 'completed'].includes(key))
                  .map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
              </select>
            )}
            <select value={params.sort} onChange={(e) => set({ ...params, page: 1, sort: e.target.value })}>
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
                {kind === 'customers' && (
                  <small>{[r.signer, r.email, r.phone].filter(Boolean).join(' · ')}</small>
                )}
                {r.code && (
                  <small>
                    {r.code} · {r.contract_type}
                  </small>
                )}
                <small>{new Date(r.created_at).toLocaleDateString('vi-VN')}</small>
              </div>
              {r.strokes && (
                <>
                  <Ink lines={r.strokes} />
                  {r.id === data.defaultId ? (
                    <strong className="default-badge">Mặc định</strong>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={() => run(() => signatures.setDefault(r.id), 'Đã đặt chữ ký mặc định')}
                    >
                      Đặt làm mặc định
                    </button>
                  )}
                </>
              )}
              {received && (
                <>
                  <span className={r.status === 'completed' ? 'done' : r.status}>{labels[r.status]}</span>
                  <strong>{r.needs_signature ? 'Chờ bạn ký' : 'Bạn đã ký'}</strong>
                  <button
                    className={r.needs_signature ? 'primary' : ''}
                    onClick={() => navigate('/sign/' + r.id)}
                  >
                    {r.needs_signature ? 'Xem và ký' : 'Xem hợp đồng'}
                  </button>
                </>
              )}
              {doc && !received && (
                <>
                  <span className={r.status === 'completed' ? 'done' : r.status}>{labels[r.status]}</span>
                  {r.status !== 'draft' && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const detail = await api.get(r.id);
                          if (detail.shared && detail.status === 'processing')
                            return navigate('/sign/' + r.id);
                          edit({ ...detail, view: true, tags: [] });
                        })
                      }
                    >
                      {r.status === 'processing'
                        ? 'Xem và ký'
                        : r.status === 'completed'
                          ? 'Xem hợp đồng'
                          : 'Tải PDF'}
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
              {!received && (!doc || ['draft', 'processing'].includes(r.status)) && (
                <>
                  {(!doc || r.status === 'draft') && (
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
                  )}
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
