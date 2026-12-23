import { createContext, useContext, useState, useRef, useLayoutEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Trash2, CalendarClock, Undo2, CircleX, ShieldCheck } from 'lucide-react';

const PopupContext = createContext(null);
export const usePopup = () => useContext(PopupContext);
export function PopupProvider({ children }) {
  const [request, setRequest] = useState(null);
  const pending = useRef(null);
  const location = useLocation();
  const ask = useCallback(
    (options) =>
      new Promise((resolve) => {
        if (pending.current) return resolve(null);
        pending.current = resolve;
        setRequest(options);
      }),
    [],
  );
  const finish = useCallback((result) => {
    pending.current?.(result);
    pending.current = null;
    setRequest(null);
  }, []);
  useLayoutEffect(() => () => finish(null), [location.key, finish]);
  return (
    <PopupContext.Provider value={ask}>
      {children}
      {request && <Popup {...request} finish={finish} />}
    </PopupContext.Provider>
  );
}
function Popup({ kind, title, subject, description, action, previous, finish }) {
  const modal = useRef(null);
  const input = useRef(null);
  const [value, setValue] = useState('');
  const reason = kind === 'recall' || kind === 'reject';
  const date = kind === 'date';
  const Icon = { recall: Undo2, reject: CircleX, remove: Trash2, date: CalendarClock, account: ShieldCheck }[
    kind
  ];
  const min = Math.max(Date.now(), Date.parse(previous) || 0);
  const valid = date ? Date.parse(value) > min : !reason || !!value.trim();
  useLayoutEffect(() => {
    const el = modal.current;
    el.showModal();
    input.current?.focus();
    return () => el.close();
  }, []);
  function submit(e) {
    e.preventDefault();
    if (!valid) return;
    finish(date ? new Date(value).toISOString() : reason ? value.trim() : true);
  }
  return (
    <dialog
      ref={modal}
      aria-labelledby="popup-title"
      aria-describedby="popup-note"
      className={'action-popup ' + (date || kind === 'account' ? 'neutral' : 'destructive')}
      onCancel={(e) => {
        e.preventDefault();
        finish(null);
      }}
      onClick={(e) => {
        if (e.target === modal.current) finish(null);
      }}
    >
      <form onSubmit={submit}>
        <div className="popup-heading">
          <div className="popup-icon">
            <Icon size={22} />
          </div>
          <h2 id="popup-title">{title}</h2>
          <button
            type="button"
            className="popup-close"
            aria-label="Đóng"
            title="Đóng"
            onClick={() => finish(null)}
          >
            <X size={19} />
          </button>
        </div>
        <div className="popup-body">
          <strong>{subject}</strong>
          <p id="popup-note">{description}</p>
          {reason && (
            <>
              <label htmlFor="popup-field">
                {kind === 'reject' ? 'Lý do từ chối' : 'Lý do thu hồi'} <em>*</em>
              </label>
              <textarea
                id="popup-field"
                ref={input}
                autoComplete="off"
                rows={4}
                required
                maxLength={500}
                placeholder="Nhập lý do…"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              <small>{value.length}/500</small>
            </>
          )}
          {date && (
            <>
              <label htmlFor="popup-field">
                Ngày và giờ ({Intl.DateTimeFormat().resolvedOptions().timeZone})
              </label>
              <input
                id="popup-field"
                ref={input}
                type="datetime-local"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              {value && !valid && <p className="danger">Chọn thời điểm sau hiện tại và sau hạn cũ.</p>}
            </>
          )}
        </div>
        <div className="popup-actions">
          <button type="button" onClick={() => finish(null)}>
            Hủy
          </button>
          <button type="submit" disabled={!valid}>
            <Icon size={16} />
            {action}
          </button>
        </div>
      </form>
    </dialog>
  );
}
