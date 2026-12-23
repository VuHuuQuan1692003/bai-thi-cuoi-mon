import { FileText, Columns2, ZoomOut, ZoomIn, RefreshCw, MapPin } from 'lucide-react';
import { toast } from '../toast';
import { useState, useEffect } from 'react';
import http from '../api/http';
import PdfBoard from './PdfBoard';

export default function ContractPreview({ row, shared = false, invite = '' }) {
  const pending = (f) =>
    (shared || row.self) && row.status === 'processing'
      ? (f.placements || []).filter((m) => row.parties[m.party]?.mine && !row.parties[m.party].signed)
      : [];
  const [selected, select] = useState(() => row.files.find((f) => pending(f).length)?.id ?? row.files[0]?.id);
  const [original, setOriginal] = useState(false);
  const [zoom, setZoom] = useState(100);
  const complete = row.status === 'completed';
  const signed = complete || (row.status === 'processing' && row.parties?.some((p) => p.signed));
  const version = signed && !original ? 'signed' : 'original';
  const url = (shared ? '/signing/' : '/contracts/') + row.id + '/files/' + selected + '/' + version;
  const revision = row.parties?.filter((p) => p.signed).length;
  useEffect(() => setOriginal(false), [revision, complete]);
  if (!row.files.length) return null;
  return (
    <section className="pdf-preview">
      <div className="bar preview-heading">
        <FileText size={19} aria-hidden="true" />
        <strong className="preview-title">{row.files.find((f) => f.id === selected)?.name}</strong>
        <small>{version === 'original' ? 'Bản gốc' : complete ? 'Bản đã ký' : 'Bản đang ký'}</small>
        {signed && (
          <button type="button" onClick={() => setOriginal(!original)}>
            <Columns2 size={17} aria-hidden="true" />
            {original ? 'Xem chữ ký' : 'So sánh bản gốc'}
          </button>
        )}
      </div>
      {row.files.length > 1 && (
        <select
          aria-label="Chọn PDF để xem"
          value={selected}
          onChange={(e) => select(Number(e.target.value))}
        >
          {row.files.map((f) => (
            <option value={f.id} key={f.id}>
              {f.name}
              {pending(f).length ? ' · ' + pending(f).length + ' vị trí cần ký' : ''}
            </option>
          ))}
        </select>
      )}
      <div className="pager">
        <button
          type="button"
          disabled={zoom <= 50}
          onClick={() => setZoom(zoom - 25)}
          data-icon-only=""
          title="Thu nhỏ"
          aria-label="Thu nhỏ"
        >
          <ZoomOut size={17} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setZoom(100)} title="Đặt lại mức thu phóng về 100%">
          {zoom}%
        </button>
        <button
          type="button"
          disabled={zoom >= 250}
          onClick={() => setZoom(zoom + 25)}
          data-icon-only=""
          title="Phóng to"
          aria-label="Phóng to"
        >
          <ZoomIn size={17} aria-hidden="true" />
        </button>
      </div>
      <Document
        marks={pending(row.files.find((f) => f.id === selected))}
        key={url + ':' + revision + ':' + complete}
        url={url}
        invite={invite}
        zoom={zoom}
      />
    </section>
  );
}

function Document({ url, invite, zoom, marks }) {
  const [file, load] = useState(null),
    [page, setPage] = useState(1),
    [focus, setFocus] = useState(null),
    [error, fail] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    http
      .get(url, {
        responseType: 'blob',
        headers: invite ? { 'X-Invite': invite } : {},
        signal: controller.signal,
      })
      .then((r) => load(r.data))
      .catch(() => {
        if (!controller.signal.aborted) {
          fail(true);
          toast.error('Không mở được tài liệu. Hãy kiểm tra quyền truy cập và tải lại trang.');
        }
      });
    return () => controller.abort();
  }, [url, invite]);
  if (error)
    return (
      <button type="button" onClick={() => window.location.reload()}>
        <RefreshCw size={17} aria-hidden="true" />
        Thử tải lại trang
      </button>
    );
  if (!file) return <p>Đang tải tài liệu…</p>;
  return (
    <>
      {marks.length > 0 && (
        <div className="signature-jumps">
          <strong>Vị trí cần ký</strong>
          {marks.map((m, i) => (
            <button
              type="button"
              key={i}
              onClick={() => {
                setPage(m.page);
                setFocus({ mark: m });
              }}
            >
              <MapPin size={17} aria-hidden="true" />#{i + 1} · Trang {m.page}
            </button>
          ))}
        </div>
      )}
      <div className="preview-scroll">
        <PdfBoard
          zoom={zoom}
          file={file}
          page={page}
          setPage={(p) => {
            setFocus(null);
            setPage(p);
          }}
          focus={focus}
          marks={marks.filter((m) => m.page === page)}
          parties={[]}
        />
      </div>
    </>
  );
}
