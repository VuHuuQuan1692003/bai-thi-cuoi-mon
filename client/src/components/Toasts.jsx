import { X } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { dismiss, subscribe, snapshot, toast } from '../toast';
import './toasts.css';
function Toast({ item: { type, id, message } }) {
  const [hover, setHover] = useState(false),
    [focus, setFocus] = useState(false);
  useEffect(() => {
    if (hover || focus) return;
    const timer = setTimeout(() => dismiss(id), type === 'success' ? 4000 : 8000);
    return () => clearTimeout(timer);
  }, [id, type, hover, focus]);
  return (
    <div
      className={'ink-toast ink-toast-' + type}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
    >
      <span aria-hidden="true">{{ info: 'i', success: '✓', error: '×', warning: '!' }[type]}</span>
      <div role={type === 'error' ? 'alert' : 'status'}>{message}</div>
      <button
        type="button"
        onClick={() => dismiss(id)}
        data-icon-only=""
        title="Đóng thông báo"
        aria-label="Đóng thông báo"
      >
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
export default function Toasts() {
  const items = useSyncExternalStore(subscribe, snapshot);
  useEffect(() => {
    if (sessionStorage.getItem('inkflow.expired')) {
      sessionStorage.removeItem('inkflow.expired');
      toast.warning('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }
  }, []);
  return (
    <aside className="ink-toasts" aria-label="Thông báo">
      {items.map((item) => (
        <Toast key={item.id} item={item} />
      ))}
    </aside>
  );
}
