import { usePopup } from './Popup';
import { RefreshCw, LockOpen, Lock, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from '../toast';
import { useState, useEffect } from 'react';
import http, { errorMessage } from '../api/http';
import { useAuth } from '../context/AuthContext';
export default function Accounts() {
  const { user } = useAuth();
  const [params, set] = useState({ page: 1, q: '', sort: 'new' }),
    [data, load] = useState(null),
    [busy, wait] = useState(false),
    [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    let live = true;
    load(null);
    setLoadFailed(false);
    http
      .get('/users', { params })
      .then((r) => {
        if (live) load(r.data);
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
  const ask = usePopup();
  async function change(r, body, label) {
    const action = body.role ? (body.role === 'admin' ? 'Cấp quyền quản trị' : 'Gỡ quyền quản trị') : label;
    if (
      !(await ask({
        kind: 'account',
        title: action + ' tài khoản',
        subject: r.email,
        description: 'Các phiên đăng nhập hiện tại của tài khoản này sẽ kết thúc.',
        action,
      }))
    )
      return;
    wait(true);
    try {
      await http.patch('/users/' + r.id, body);
      toast.success(label + ' thành công.');
      set({ ...params });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="card">
      <h2>Quản lý tài khoản</h2>
      <div className="bar">
        <input
          aria-label="Tìm tài khoản"
          placeholder="Tên hoặc email"
          maxLength={120}
          value={params.q}
          onChange={(e) => set({ ...params, page: 1, q: e.target.value })}
        />
        <select
          aria-label="Vai trò"
          onChange={(e) => set({ ...params, page: 1, role: e.target.value || undefined })}
        >
          <option value="">Mọi vai trò</option>
          <option value="admin">Quản trị</option>
          <option value="user">Người dùng</option>
        </select>
        <select aria-label="Sắp xếp" onChange={(e) => set({ ...params, page: 1, sort: e.target.value })}>
          <option value="new">Mới nhất</option>
          <option value="old">Cũ nhất</option>
          <option value="name">Tên A–Z</option>
        </select>
      </div>
      {loadFailed && (
        <button onClick={() => set({ ...params })}>
          <RefreshCw size={17} aria-hidden="true" />
          Thử lại
        </button>
      )}
      {!data && !loadFailed && <p>Đang tải…</p>}
      {data && !data.rows.length && <p>Không tìm thấy tài khoản.</p>}
      {data?.rows.map((r) => (
        <div className="line" key={r.id}>
          <details className="grow">
            <summary>
              {r.name} · {r.email}
            </summary>
            {r.company} {r.position} · Tạo ngày {new Date(r.created_at).toLocaleDateString('vi-VN')}
          </details>
          <span>
            {r.role} · {r.locked ? 'Đã khóa' : r.pending_activation ? 'Chờ kích hoạt' : 'Hoạt động'}
          </span>
          {r.id !== user.id && (
            <>
              <button
                disabled={busy}
                onClick={() => change(r, { locked: !r.locked }, r.locked ? 'Mở khóa' : 'Khóa')}
              >
                {r.locked ? <LockOpen size={17} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}
                {r.locked ? 'Mở khóa' : 'Khóa'}
              </button>
              <button
                disabled={busy || !!r.pending_activation}
                onClick={() => change(r, { role: r.role === 'admin' ? 'user' : 'admin' }, 'Đổi quyền')}
              >
                <ShieldCheck size={17} aria-hidden="true" />
                {r.role === 'admin' ? 'Gỡ quyền quản trị' : 'Cấp quyền quản trị'}
              </button>
            </>
          )}
        </div>
      ))}
      {data && (
        <div className="bar">
          <button
            disabled={params.page === 1}
            onClick={() => set({ ...params, page: params.page - 1 })}
            data-icon-only=""
            title="Trang trước"
            aria-label="Trang trước"
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          Trang {params.page} · {data.total} tài khoản
          <button
            disabled={params.page * 8 >= data.total}
            onClick={() => set({ ...params, page: params.page + 1 })}
            data-icon-only=""
            title="Trang sau"
            aria-label="Trang sau"
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
