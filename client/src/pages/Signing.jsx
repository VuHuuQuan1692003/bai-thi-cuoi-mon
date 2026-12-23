import { usePopup } from '../components/Popup';
import { UserRoundCog, RefreshCw, Download, PenLine, CircleX, Send, ArrowLeft } from 'lucide-react';
import { toast } from '../toast';
import History from '../components/History';
import SigningWorkspace from '../components/SigningWorkspace';
import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import http, { errorMessage } from '../api/http';
import SignaturePicker, { useSignatures, selectedSignature } from '../components/SignaturePicker';
import { useAuth } from '../context/AuthContext';

export default function Signing() {
  const ask = usePopup();
  const navigate = useNavigate();
  const { id } = useParams();
  const { hash } = useLocation();
  const { user, logout } = useAuth();
  const [failed, fail] = useState(false);
  const [consent, agree] = useState(false);
  const [row, setRow] = useState(null),
    [choice, setChoice] = useState({}),
    [busy, wait] = useState(false);
  const url = '/signing/' + id;
  const headers = { 'X-Invite': hash.slice(1, 65) };
  useEffect(() => {
    let live = true;
    agree(false);
    fail(false);
    setRow(null);
    setChoice({});

    http
      .get(url, { headers: { 'X-Invite': hash.slice(1, 65) } })
      .then((r) => live && setRow(r.data))
      .catch((e) => {
        if (live) {
          fail(true);
          toast.error(errorMessage(e));
        }
      });
    return () => {
      live = false;
    };
  }, [url, hash]);
  async function run(fn) {
    wait(true);

    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      wait(false);
    }
  }
  async function download(f, version) {
    const { data } = await http.get(url + '/files/' + f.id + '/' + version, {
      headers,
      responseType: 'blob',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = (version === 'signed' ? 'Da-ky-' : '') + f.name;
    a.click();
    toast.success('Đã bắt đầu tải PDF.');
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  const processing = row?.status === 'processing';
  const canSign = processing && row.parties.some((p) => p.mine && !p.signed && !p.waiting);
  const options = useSignatures(canSign);
  const signature = selectedSignature(options, choice);
  return (
    <section className="signing-page">
      <Link to={row?.owner ? '/contracts' : '/invited'}>
        <ArrowLeft size={17} aria-hidden="true" />
        {row?.owner ? 'Hợp đồng của tôi' : 'Hợp đồng được mời ký'}
      </Link>
      {failed ? (
        <button onClick={() => window.location.reload()}>Thử lại</button>
      ) : (
        !row && <p>Đang tải hợp đồng…</p>
      )}
      {row && (
        <SigningWorkspace row={row} shared invite={hash.slice(1, 65)}>
          <h1>{row?.name || 'Ký hợp đồng'}</h1>
          <p>
            {user.email} ·{' '}
            <button onClick={logout}>
              <UserRoundCog size={17} aria-hidden="true" />
              Đổi tài khoản
            </button>
          </p>

          <fieldset disabled={busy}>
            <h3>
              {row.code} ·{' '}
              {
                {
                  processing: 'Đang xử lý',
                  completed: 'Hoàn thành',
                  expired: 'Hết hạn ký',
                  rejected: 'Đã từ chối',
                  cancelled: 'Đã thu hồi',
                }[row.status]
              }
            </h3>
            {row.deadline && <p>Hạn ký · {new Date(row.deadline).toLocaleString('vi-VN')}</p>}
            {row.stopped_at && (
              <p>
                {new Date(row.stopped_at).toLocaleString('vi-VN')}{' '}
                {row.stopped_by && ' · Tài khoản #' + row.stopped_by} {row.stop_reason}
              </p>
            )}
            {row.parties.map((p, i) => (
              <div key={i} className="line">
                <div className="grow">
                  Bên {String.fromCharCode(65 + i)} · {p.name} · {p.signer} {p.mine ? '(Bạn)' : ''}
                </div>
                {p.waiting && <small>Chờ gửi lời mời</small>}
                {processing && p.internal && !p.signed && <small>Đã mời ký nội bộ</small>}
                {processing && row.emailConfigured && p.delivery && !p.signed && (
                  <small>
                    {{ sent: 'Đã gửi thư', pending: 'Chờ gửi thư', failed: 'Gửi thư lỗi' }[p.delivery]}
                    {p.delivery !== 'sent' && (
                      <button
                        onClick={() =>
                          run(async () => {
                            const { data } = await http.post(url + '/resend', { target: p.target });
                            setRow((await http.get(url)).data);
                            if (data.sent) toast.success('Đã gửi lại.');
                            else toast.error('Chưa gửi được thư.');
                          })
                        }
                      >
                        <RefreshCw size={17} aria-hidden="true" />
                        Thử lại
                      </button>
                    )}
                  </small>
                )}
                <strong>
                  {p.signed
                    ? 'Đã ký · ' + new Date(p.signedAt).toLocaleString('vi-VN')
                    : processing
                      ? 'Chờ ký'
                      : 'Chưa ký'}
                </strong>
              </div>
            ))}
            <History row={row} />
            <h3>Tài liệu hợp đồng</h3>
            {row.files.map((f) => (
              <div className="line" key={f.id}>
                <div className="grow">
                  {f.name}
                  <small>
                    {f.placements
                      .filter((m) => row.parties[m.party].mine)
                      .map((m) => 'Ký trang ' + m.page)
                      .join(' · ')}
                  </small>
                </div>
                <button onClick={() => run(() => download(f, 'original'))}>
                  <Download size={17} aria-hidden="true" />
                  Tải bản gốc
                </button>
                {row.status === 'completed' && (
                  <button onClick={() => run(() => download(f, 'signed'))}>
                    <Download size={17} aria-hidden="true" />
                    Tải bản đã ký
                  </button>
                )}
              </div>
            ))}

            {canSign && (
              <div id="signature-pad" tabIndex={-1}>
                <h3>Chữ ký của bạn</h3>
                <p>Hãy đọc các PDF trước khi ký. Chữ ký sẽ được đặt vào tất cả vị trí của bạn.</p>
                <label>
                  <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} /> Tôi đã
                  đọc và đồng ý với nội dung hợp đồng.
                </label>
                <SignaturePicker options={options} choice={choice} onChange={setChoice} />
                <div className="bar">
                  <button
                    className="primary"
                    disabled={!signature || !consent}
                    onClick={() =>
                      run(async () => {
                        await http.post(url, { strokes: signature.strokes, consent }, { headers });
                        toast.success('Đã ghi nhận chữ ký của bạn.');
                        setRow((await http.get(url, { headers })).data);
                      })
                    }
                  >
                    <PenLine size={17} aria-hidden="true" />
                    Xác nhận ký
                  </button>
                </div>
              </div>
            )}
            {canSign && !row.owner && (
              <button
                className="danger"
                onClick={async () => {
                  const reason = await ask({
                    kind: 'reject',
                    title: 'Từ chối ký hợp đồng',
                    subject: row.name,
                    description: 'Quá trình ký sẽ dừng cho tất cả các bên. Người gửi sẽ thấy lý do của bạn.',
                    action: 'Từ chối ký',
                  });
                  if (reason)
                    run(async () => {
                      await http.post(url + '/reject', { reason }, { headers });
                      navigate('/invited', { replace: true });
                      toast.success('Đã từ chối ký.');
                    });
                }}
              >
                <CircleX size={17} />
                Từ chối ký
              </button>
            )}
            {processing && (
              <div className="bar" style={{ marginTop: 20 }}>
                <button onClick={() => run(async () => setRow((await http.get(url, { headers })).data))}>
                  <RefreshCw size={17} aria-hidden="true" />
                  Cập nhật trạng thái
                </button>
                {row.owner && row.emailConfigured && row.parties.some((p) => !p.mine && !p.signed) && (
                  <button
                    onClick={() =>
                      run(async () => {
                        const { data } = await http.post(url + '/resend');
                        setRow((await http.get(url)).data);
                        (data.failed ? toast.error : toast.success)(
                          data.failed
                            ? 'Chưa gửi được ' +
                                data.failed +
                                ' thư. Kiểm tra SMTP và địa chỉ HTTPS của ứng dụng.'
                            : 'Đã gửi lại ' + data.sent + ' lời mời. Hãy dùng liên kết mới nhất.',
                        );
                      })
                    }
                  >
                    <Send size={17} aria-hidden="true" />
                    Gửi lại lời mời
                  </button>
                )}
              </div>
            )}
          </fieldset>
        </SigningWorkspace>
      )}
    </section>
  );
}
