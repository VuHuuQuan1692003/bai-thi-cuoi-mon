import { ChevronLeft, ChevronRight, PenLine, X } from 'lucide-react';
import { toast } from '../toast';
import { useEffect, useRef, useState } from 'react';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export default function PdfBoard({
  file,
  page,
  setPage,
  marks,
  parties,
  active,
  place,
  move,
  remove,
  zoom,
  focus,
}) {
  function report(message) {
    fail(message);
    toast.error(message);
  }
  const canvas = useRef(null),
    drag = useRef(null);
  const [pdf, load] = useState(null),
    [error, fail] = useState(''),
    [ratio, ready] = useState(0);
  useEffect(() => {
    let live = true,
      task;
    async function open() {
      const lib = await import('pdfjs-dist');
      lib.GlobalWorkerOptions.workerSrc = worker;
      const data = await file.arrayBuffer();
      if (!live) return;
      task = lib.getDocument({ data, isEvalSupported: false });
      const doc = await task.promise;
      if (live) load(doc);
    }
    open().catch(() => live && report('Không đọc được PDF. Hãy chọn tệp khác không có mật khẩu.'));
    return () => {
      live = false;
      task?.destroy();
    };
  }, [file]);
  useEffect(() => {
    if (!pdf) return;
    let live = true,
      task;
    ready(0);
    fail('');
    pdf
      .getPage(page)
      .then(async (sheet) => {
        if (!live) return;
        const size = sheet.getViewport({ scale: 1 });
        const viewport = sheet.getViewport({ scale: Math.min(1500 / size.width, 2400 / size.height) });
        const el = canvas.current;
        el.width = viewport.width;
        el.height = viewport.height;
        task = sheet.render({ canvasContext: el.getContext('2d'), viewport });
        await task.promise;
        if (live) ready(size.width / size.height);
      })
      .catch(() => live && report('Không hiển thị được trang PDF'));
    return () => {
      live = false;
      task?.cancel();
    };
  }, [pdf, page]);
  const marker = useRef(null);
  useEffect(() => {
    if (ratio && focus) marker.current?.scrollIntoView({ block: 'center', inline: 'center' });
  }, [focus, ratio]);
  const width = Math.min(0.24, 0.72 / ratio),
    height = (width * ratio) / 3;
  function position(e, dx = width / 2, dy = height / 2) {
    const rect = canvas.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1 - width, (e.clientX - rect.left) / rect.width - dx)),
      y: Math.max(0, Math.min(1 - height, (e.clientY - rect.top) / rect.height - dy)),
    };
  }
  return (
    <>
      <div className="pager">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
          data-icon-only=""
          title="Trang trước"
          aria-label="Trang trước"
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        Trang {page} / {pdf?.numPages || '…'}
        <button
          type="button"
          disabled={!pdf || page >= pdf.numPages}
          onClick={() => setPage(page + 1)}
          data-icon-only=""
          title="Trang sau"
          aria-label="Trang sau"
        >
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
      {!error && !ratio && <p>Đang mở PDF…</p>}
      <div
        className="paper"
        style={{
          display: ratio ? 'block' : 'none',
          width: zoom ? zoom + '%' : undefined,
          margin: zoom ? 'auto' : undefined,
        }}
      >
        <canvas
          ref={canvas}
          onClick={place && ((e) => place({ ...position(e), party: active }))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const key = e.dataTransfer.getData('application/inkflow');
            if (place && parties.some((p) => p.key === key)) place({ ...position(e), party: key });
          }}
        />
        {!!ratio &&
          marks.map((m, i) => {
            const bounds = {
              left: m.x * 100 + '%',
              top: m.y * 100 + '%',
              width: width * 100 + '%',
              height: height * 100 + '%',
            };
            if (!place)
              return (
                <button
                  type="button"
                  key={i}
                  className="pending-signature"
                  style={bounds}
                  ref={focus?.mark === m ? marker : null}
                  title="Đến ô vẽ chữ ký"
                  onClick={() => document.getElementById('signature-pad')?.focus()}
                >
                  <PenLine size={17} aria-hidden="true" />
                  Ký tại đây
                </button>
              );
            const index = parties.findIndex((p) => p.key === m.party);
            const party = parties[index];
            return (
              <div
                key={m.key}
                className="stamp"
                style={{
                  '--tone': tone(index),
                  ...bounds,
                }}
                title={party.name + ' · ' + party.signer}
                onPointerDown={(e) => {
                  if (e.target.closest('button')) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const r = canvas.current.getBoundingClientRect();
                  drag.current = {
                    dx: (e.clientX - r.left) / r.width - m.x,
                    dy: (e.clientY - r.top) / r.height - m.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
                    move(m.key, position(e, drag.current.dx, drag.current.dy));
                }}
                onLostPointerCapture={() => (drag.current = null)}
              >
                <b>{party.signer || party.name || 'Bên ' + (index + 1)}</b>
                <button
                  type="button"
                  onClick={() => remove(m.key)}
                  data-icon-only=""
                  title="Xóa chân ký"
                  aria-label="Xóa chân ký"
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
            );
          })}
      </div>
    </>
  );
}
export function tone(i) {
  return ['#00776b', '#3554bb', '#a34818', '#973382', '#27638e'][i % 5];
}
