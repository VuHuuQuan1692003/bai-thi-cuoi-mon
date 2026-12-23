import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Inbox,
  Files,
  ArrowRight,
  RefreshCw,
  FilePenLine,
  Clock3,
  CheckCircle2,
  CalendarX2,
  CircleX,
  Ban,
  Wallet,
  ReceiptText,
} from 'lucide-react';
import contracts from '../api/contracts';
import { money } from '../components/Editor';
import { toast } from '../toast';
import { errorMessage } from '../api/http';
import Accounts from '../components/Accounts';
export default function Dashboard({ admin = false }) {
  const [stats, setStats] = useState(null),
    [failed, fail] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    fail(false);
    setStats(null);
    contracts
      .stats(admin)
      .then((data) => {
        if (live) setStats(data);
      })
      .catch((e) => {
        if (live) {
          fail(true);
          toast.error(errorMessage(e));
        }
      });
    return () => {
      live = false;
    };
  }, [admin, retry]);
  return (
    <>
      <div className="bar">
        <div>
          <small className="eyebrow">{admin ? 'Quản trị hệ thống' : 'Không gian cá nhân'}</small>
          <h1>{admin ? 'Toàn hệ thống' : 'Dashboard'}</h1>
        </div>
        {!admin && (
          <Link className="primary dashboard-new" to="/contracts/new">
            <Plus size={17} />
            Tạo hợp đồng
          </Link>
        )}
      </div>
      {failed ? (
        <button onClick={() => setRetry(retry + 1)}>
          <RefreshCw size={17} />
          Thử lại
        </button>
      ) : (
        !stats && <p>Đang tải…</p>
      )}
      {stats && (
        <div className="stats">
          {[
            [FilePenLine, 'Nháp', stats.draft, 'blue'],
            [Clock3, 'Đang xử lý', stats.processing, 'amber'],
            [CheckCircle2, 'Hoàn thành', stats.completed, 'green'],
            [Wallet, 'Phí tích lũy', money(stats.fees), 'dark'],
            [CalendarX2, 'Hết hạn ký', stats.expired, 'orange'],
            [CircleX, 'Đã từ chối', stats.rejected, 'red'],
            [Ban, 'Đã hủy', stats.cancelled, 'gray'],
            [ReceiptText, 'Phí tạm tính', money(stats.pendingFees), 'violet'],
          ].map(([Icon, label, n, tone]) => (
            <section key={label} className={'metric ' + tone}>
              <div>
                <small>{label}</small>
                <b>{n}</b>
              </div>
              <Icon size={19} aria-hidden="true" />
            </section>
          ))}
        </div>
      )}

      {admin ? (
        <Accounts />
      ) : (
        <div className="dashboard-links">
          <Link className="card" to="/contracts">
            <Files />
            Hợp đồng của tôi
            <ArrowRight />
          </Link>
          <Link className="card" to="/invited">
            <Inbox />
            Hợp đồng được mời ký
            <ArrowRight />
          </Link>
        </div>
      )}
    </>
  );
}
