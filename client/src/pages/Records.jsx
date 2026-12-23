import { usePopup } from '../components/Popup';
import {
  Plus,
  Search,
  RefreshCw,
  Star,
  PenLine,
  Eye,
  Copy,
  CalendarClock,
  Undo2,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from '../toast';

import customers from '../api/customers';
import { useEffect, useState } from 'react';
import contracts from '../api/contracts';
import { useNavigate } from 'react-router-dom';
import signatures from '../api/signatures';
import tags from '../api/tags';
import http, { errorMessage } from '../api/http';
import Editor from '../components/Editor';
import Ink from '../components/Ink';
const inbox = { list: async (params) => (await http.get('/signing', { params })).data };
const labels = {
  draft: 'Nháp',
  processing: 'Đang xử lý',
  completed: 'Hoàn thành',
  expired: 'Hết hạn ký',
  rejected: 'Đã từ chối',
  cancelled: 'Đã hủy',
};
export default function Records({ kind }) {
  const ask = usePopup();
  const navigate = useNavigate();
  const received = kind === 'invited';
  const api = { invited: inbox, contracts, signatures, tags, customers }[kind],
    title = {
      customers: 'Khách hàng',
      contracts: 'Hợp đồng của tôi',
      invited: 'Hợp đồng được mời ký',
      signatures: 'Chữ ký',
      tags: 'Nhãn',
    }[kind];
  const [params, set] = useState({ page: 1, q: '', sort: 'new' }),
    [data, load] = useState(null),
    [row, edit] = useState(null),
    [busy, wait] = useState(false),
    [loadFailed, setLoadFailed] = useState(false);
  const doc = api === contracts || received;
  useEffect(() => {
    let live = true;
    load(null);
    setLoadFailed(false);
    api
      .list(params)
      .then((list) => {
        if (live) load(list);
      })
      .catch((e) => {
        if (live) {
          setLoadFailed(true);
          toast.error(errorMessage(e));
        }
      });
    return () => {
      live = false;
    };
  }, [params]);
  async function run(task, msg, nextRow = null) {
    if (busy) return;
    wait(true);

    try {
      await task();
      if (msg) {
        toast.success(msg);
        edit(nextRow);
        set({ ...params, page: 1 });
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      wait(false);
    }
  }

  return (
    <>
      <div className="bar">
        <div>
          <small className="eyebrow">Không gian cá nhân</small>
          <h1>{title}</h1>
        </div>
        {!received && (
          <button
            className="primary"
            disabled={!data || busy}
            onClick={() => {
              if (doc) return navigate('/contracts/new');
              edit({});
            }}
          >
            <Plus size={17} aria-hidden="true" />
            {doc ? 'Tạo hợp đồng' : (kind === 'customers' ? 'Thêm ' : 'Tạo ') + title.toLowerCase()}
          </button>
        )}
      </div>

      {loadFailed && (
        <button onClick={() => set({ ...params })}>
          <RefreshCw size={17} aria-hidden="true" />
          Thử lại
        </button>
      )}
      {api && (
        <div className="card records">
          <div className="bar filters">
            <div className="search-field">
              <Search size={17} aria-hidden="true" />
              <input
                aria-label="Tìm theo tên"
                type="search"
                placeholder="Tìm theo tên…"
                maxLength={120}
                value={params.q}
                onChange={(e) => set({ ...params, page: 1, q: e.target.value })}
              />
            </div>
            {doc && (
              <select
                aria-label="Trạng thái"
                value={params.status || ''}
                onChange={(e) => set({ ...params, page: 1, status: e.target.value || undefined })}
              >
                <option value="">Tất cả trạng thái</option>
                {Object.entries(labels)
                  .filter(([key]) => !received || key !== 'draft')
                  .map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
              </select>
            )}
            <select
              aria-label="Sắp xếp"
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
                {kind === 'customers' && (
                  <small>{[r.signer, r.email, r.phone].filter(Boolean).join(' · ')}</small>
                )}
                {r.code && (
                  <small>
                    {r.code} · {r.contract_type}
                  </small>
                )}
                <small>{new Date(r.created_at).toLocaleDateString('vi-VN')}</small>
                {doc && r.deadline && <small>Hạn ký · {new Date(r.deadline).toLocaleString('vi-VN')}</small>}
                {doc && r.stop_reason && <small>Lý do · {r.stop_reason}</small>}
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
                      <Star size={17} aria-hidden="true" />
                      Đặt làm mặc định
                    </button>
                  )}
                </>
              )}

              {received && (
                <>
                  <span className={r.status === 'completed' ? 'done' : r.status}>{labels[r.status]}</span>
                  {r.status === 'processing' && (
                    <strong>
                      {r.needs_signature
                        ? 'Chờ bạn ký'
                        : r.sent_at || r.internal_at
                          ? 'Bạn đã ký'
                          : 'Chờ gửi thư'}
                    </strong>
                  )}
                  <button
                    className={r.needs_signature ? 'primary' : ''}
                    onClick={() => navigate('/sign/' + r.id)}
                  >
                    {r.needs_signature ? (
                      <PenLine size={17} aria-hidden="true" />
                    ) : (
                      <Eye size={17} aria-hidden="true" />
                    )}
                    {r.needs_signature ? 'Xem và ký' : 'Xem hợp đồng'}
                  </button>
                </>
              )}
              {doc && !received && (
                <>
                  <span className={r.status === 'completed' ? 'done' : r.status}>{labels[r.status]}</span>
                  {r.status !== 'draft' && (
                    <button disabled={busy} onClick={() => navigate('/contracts/' + r.id + '/sign')}>
                      {r.status === 'processing' ? (
                        <PenLine size={17} aria-hidden="true" />
                      ) : (
                        <Eye size={17} aria-hidden="true" />
                      )}
                      {r.status === 'processing' ? 'Xem và ký' : 'Xem hợp đồng'}
                    </button>
                  )}
                  {['expired', 'rejected', 'cancelled'].includes(r.status) && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const { data } = await http.post('/contracts/' + r.id + '/copy');
                          toast.success('Đã sao chép thành bản nháp.');
                          navigate('/contracts/' + data.id + '/edit');
                        })
                      }
                      data-icon-only=""
                      title="Sao chép thành nháp"
                      aria-label="Sao chép thành nháp"
                    >
                      <Copy size={17} aria-hidden="true" />
                    </button>
                  )}
                  {r.status === 'processing' && (
                    <button
                      disabled={busy}
                      onClick={async () => {
                        const deadline = await ask({
                          kind: 'date',
                          title: r.deadline ? 'Gia hạn ký' : 'Đặt hạn ký',
                          subject: r.name,
                          action: 'Lưu hạn ký',
                          previous: r.deadline,
                          description: r.deadline
                            ? 'Hạn hiện tại · ' + new Date(r.deadline).toLocaleString('vi-VN')
                            : 'Sau thời điểm này, các bên sẽ không thể ký hợp đồng.',
                        });
                        if (deadline)
                          run(
                            () => http.patch('/contracts/' + r.id + '/deadline', { deadline }),
                            'Đã cập nhật hạn ký',
                          );
                      }}
                    >
                      <CalendarClock size={17} />
                      {r.deadline ? 'Gia hạn' : 'Đặt hạn ký'}
                    </button>
                  )}
                  {r.status === 'processing' && (
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={async () => {
                        const reason = await ask({
                          kind: 'recall',
                          title: 'Thu hồi hợp đồng',
                          subject: r.name,
                          description:
                            'Tất cả các bên sẽ dừng ký. Phí đã ghi nhận vẫn được giữ. Bạn không thể hoàn tác thao tác này.',
                          action: 'Thu hồi',
                        });
                        if (reason)
                          run(() => contracts.transition(r.id, 'cancelled', reason), 'Đã thu hồi hợp đồng');
                      }}
                    >
                      <Undo2 size={17} aria-hidden="true" />
                      Thu hồi
                    </button>
                  )}
                </>
              )}
              {!received && (!doc || r.status === 'draft') && (
                <>
                  {(!doc || r.status === 'draft') && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        doc
                          ? navigate('/contracts/' + r.id + '/edit')
                          : run(async () => edit(await api.get(r.id)))
                      }
                      data-icon-only=""
                      title="Sửa"
                      aria-label="Sửa"
                    >
                      <Pencil size={17} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={async () =>
                      (await ask({
                        kind: 'remove',
                        title:
                          'Xóa ' +
                          (doc
                            ? 'bản nháp'
                            : { customers: 'khách hàng', signatures: 'mẫu chữ ký', tags: 'nhãn' }[kind]),
                        subject: r.name || 'Bản nháp chưa đặt tên',
                        description: 'Bạn có chắc muốn xóa mục này khỏi danh sách?',
                        action: 'Xóa',
                      })) && run(() => api.remove(r.id), 'Đã xóa')
                    }
                    data-icon-only=""
                    title="Xóa"
                    aria-label="Xóa"
                  >
                    <Trash2 size={17} aria-hidden="true" />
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
                data-icon-only=""
                title="Trang trước"
                aria-label="Trang trước"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <button
                disabled={params.page * 8 >= data.total || busy}
                onClick={() => set({ ...params, page: params.page + 1 })}
                data-icon-only=""
                title="Trang sau"
                aria-label="Trang sau"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </footer>
          )}
        </div>
      )}
      {!data && !loadFailed && <p>Đang tải…</p>}
      {row && (
        <Editor
          {...{ kind, row, run, busy, api }}
          close={() => {
            edit(null);
          }}
        />
      )}
    </>
  );
}
