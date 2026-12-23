import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  MailOpen,
  CheckCheck,
  FileSignature,
  PenLine,
  CheckCircle2,
  CircleX,
  Undo2,
  Clock3,
  CalendarX2,
  CalendarPlus,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
} from 'lucide-react';
import http, { errorMessage } from '../api/http';
import { toast } from '../toast';

const Context = createContext(null);
const types = {
  started: [FileSignature, 'Hợp đồng mới cần ký'],
  signed: [PenLine, 'Đối tác đã ký'],
  completed: [CheckCircle2, 'Hợp đồng đã hoàn thành'],
  rejected: [CircleX, 'Hợp đồng bị từ chối'],
  cancelled: [Undo2, 'Hợp đồng đã thu hồi'],
  due: [Clock3, 'Sắp hết hạn ký'],
  expired: [CalendarX2, 'Đã hết hạn ký'],
  extended: [CalendarPlus, 'Hạn ký đã được cập nhật'],
};
function detail(item) {
  if (item.action === 'extended' || item.action === 'due')
    return 'Hạn ký · ' + new Date(item.detail.split(' → ').at(-1)).toLocaleString('vi-VN');
  if (item.detail) return 'Lý do · ' + item.detail;
  return '';
}
function relative(value) {
  const minutes = Math.floor((Date.now() - Date.parse(value)) / 60000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return minutes + ' phút trước';
  if (minutes < 1440) return Math.floor(minutes / 60) + ' giờ trước';
  return new Date(value).toLocaleString('vi-VN');
}
const fetchList = async (page, unread, limit, signal) =>
  (await http.get('/notifications', { params: { page, unread: unread ? 1 : 0, limit }, signal })).data;

export function NotificationProvider({ children }) {
  const [feed, setFeed] = useState(null),
    [failed, fail] = useState(false),
    [busy, wait] = useState(false);
  const latest = useRef(null),
    current = useRef(null);
  const refresh = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    try {
      const result = await fetchList(1, false, 5, controller.signal);
      if (controller.signal.aborted) return;
      if (latest.current !== null && result.latest > latest.current) {
        const fresh = result.rows.filter((n) => n.id > latest.current && !n.read_at);
        if (fresh.length) {
          const first = fresh[0];
          toast.info(
            types[first.action][1] +
              ' · ' +
              (first.code || first.name) +
              (fresh.length > 1 ? ' và các thông báo mới khác' : ''),
          );
        }
      }
      latest.current = result.latest;
      setFeed(result);
      fail(false);
    } catch (e) {
      if (!controller.signal.aborted) fail(true);
    }
  }, []);
  useEffect(() => {
    refresh();
    const tick = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      current.current?.abort();
    };
  }, [refresh]);
  async function mark(item) {
    if (busy) return false;
    wait(true);
    try {
      if (item) await http.patch('/notifications/' + item.id + '/read');
      else await http.patch('/notifications/read-all', { through: feed.latest });
      await refresh();
      if (!item) toast.success('Đã đánh dấu tất cả là đã đọc.');
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      wait(false);
    }
  }
  return <Context.Provider value={{ feed, failed, refresh, busy, mark }}>{children}</Context.Provider>;
}

export function NotificationBell() {
  const { feed, refresh } = useContext(Context);
  const [open, setOpen] = useState(false);
  const root = useRef(null),
    trigger = useRef(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.key]);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const unread = feed?.unread || 0;
  return (
    <div className="bell-root" ref={root}>
      <button
        className="bell-trigger"
        ref={trigger}
        aria-expanded={open}
        aria-label={'Thông báo, ' + unread + ' chưa đọc'}
        title="Thông báo"
        onClick={() => {
          if (!open) refresh();
          setOpen(!open);
        }}
      >
        <Bell size={20} />
        {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-popup">
          <Notifications compact />
        </div>
      )}
    </div>
  );
}

export default function Notifications({ compact = false }) {
  const { feed, failed, refresh, busy, mark } = useContext(Context);
  const [unread, filter] = useState(false),
    [page, setPage] = useState(1),
    [data, setData] = useState(null),
    [error, fail] = useState(false);
  const navigate = useNavigate();
  const limit = compact ? 5 : 10;
  const useFeed = compact && !unread;
  useEffect(() => {
    if (useFeed || !feed) return;
    const controller = new AbortController();
    fetchList(page, unread, limit, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        fail(false);
        if (result.page !== page) setPage(result.page);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [feed, page, unread, limit, useFeed]);
  const list = useFeed ? feed : data;
  const change = (next, onlyUnread = unread) => {
    setPage(next);
    filter(onlyUnread);
    setData(null);
    fail(false);
  };
  async function open(item) {
    if (!item.read_at && !(await mark(item))) return;
    navigate(item.owner ? '/contracts/' + item.contract_id + '/sign' : '/sign/' + item.contract_id);
  }
  return (
    <section className={'notifications ' + (compact ? 'compact' : 'card full-feed')}>
      <div className="feed-heading">
        <h2>Thông báo</h2>
        <button disabled={busy || !feed?.unread} onClick={() => mark()} title="Đánh dấu tất cả là đã đọc">
          <CheckCheck size={16} />
          Đọc tất cả
        </button>
      </div>
      <div className="feed-filters">
        {[false, true].map((flag) => (
          <button
            key={String(flag)}
            aria-pressed={unread === flag}
            onClick={() => {
              if (unread !== flag || page !== 1) change(1, flag);
            }}
          >
            {flag ? 'Chưa đọc (' + (feed?.unread || 0) + ')' : 'Tất cả'}
          </button>
        ))}
      </div>
      <div className="feed-items">
        {failed || (!useFeed && error) ? (
          <button onClick={refresh}>Thử tải lại thông báo</button>
        ) : !list ? (
          <p>Đang tải…</p>
        ) : !list.rows.length ? (
          <p>{unread ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo.'}</p>
        ) : (
          list.rows.map((item) => {
            const [Icon, title] = types[item.action];
            return (
              <div key={item.id} className={'feed-row ' + (item.read_at ? '' : 'unread')}>
                <button disabled={busy} className="feed-open" onClick={() => open(item)}>
                  <Icon className={'feed-icon ' + item.action} size={19} />
                  <span className="feed-text">
                    <b>{title}</b>
                    <span>{[item.code, item.name].filter(Boolean).join(' · ')}</span>
                    {item.actor && <span>{item.actor}</span>}
                    {item.detail && <span>{detail(item)}</span>}
                    <time
                      dateTime={item.created_at}
                      title={new Date(item.created_at).toLocaleString('vi-VN')}
                    >
                      {relative(item.created_at)}
                    </time>
                  </span>
                </button>
                {!item.read_at && (
                  <button
                    className="feed-read"
                    title="Đánh dấu đã đọc"
                    aria-label="Đánh dấu đã đọc"
                    disabled={busy}
                    onClick={() => mark(item)}
                  >
                    <MailOpen size={16} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
      {compact ? (
        <Link to="/notifications" className="feed-all">
          Xem tất cả thông báo
          <ArrowRight size={16} />
        </Link>
      ) : (
        list &&
        list.total > limit && (
          <footer>
            <button
              title="Trang trước"
              aria-label="Trang trước"
              disabled={page === 1}
              onClick={() => change(page - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            Trang {page} / {Math.ceil(list.total / limit)}
            <button
              title="Trang sau"
              aria-label="Trang sau"
              disabled={page * limit >= list.total}
              onClick={() => change(page + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </footer>
        )
      )}
    </section>
  );
}
