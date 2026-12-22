import ContractPreview from '../components/ContractPreview';
import { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import http, { errorMessage } from '../api/http';
import SignaturePicker, { useSignatures, selectedSignature } from '../components/SignaturePicker';
import { useAuth } from '../context/AuthContext';

export default function Signing() {
  const { id } = useParams();
  const { hash } = useLocation();
  const { user, logout } = useAuth();
  const [row, setRow] = useState(null),
    [choice, setChoice] = useState({}),
    [error, fail] = useState(''),
    [notice, tell] = useState(''),
    [busy, wait] = useState(false);
  const url = '/signing/' + id;
  const headers = { 'X-Invite': hash.slice(1, 65) };
  useEffect(() => {
    let live = true;
    setRow(null);
    setChoice({});
    fail('');
    http
      .get(url, { headers: { 'X-Invite': hash.slice(1, 65) } })
      .then((r) => live && setRow(r.data))
      .catch((e) => live && fail(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [url, hash]);
  async function run(fn) {
    wait(true);
    fail('');
    tell('');
    try {
      await fn();
    } catch (e) {
      fail(errorMessage(e));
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
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  const processing = row?.status === 'processing';
  const canSign = processing && row.parties.some((p) => p.mine && !p.signed);
  const options = useSignatures(canSign);
  const signature = selectedSignature(options, choice);
  return (
    <section className="card">
      <Link to={row && !row.owner ? '/invited' : '/'}>
        ← {row && !row.owner ? 'Hợp đồng được mời ký' : 'Hợp đồng'}
      </Link>
      <h1>{row?.name || 'Ký hợp đồng'}</h1>
      <p>
        {user.email} · <button onClick={logout}>Đổi tài khoản</button>
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {row && (
        <fieldset disabled={busy}>
          <h3>
            {row.code} · {processing ? 'Đang xử lý' : 'Hoàn thành'}
          </h3>
          {row.parties.map((p, i) => (
            <div key={i} className="line">
              <div className="grow">
                Bên {String.fromCharCode(65 + i)} · {p.name} · {p.signer} {p.mine ? '(Bạn)' : ''}
              </div>
              <strong>{p.signed ? 'Đã ký' : 'Chờ ký'}</strong>
            </div>
          ))}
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
              <button onClick={() => run(() => download(f, 'original'))}>Tải bản gốc</button>
              {!processing && <button onClick={() => run(() => download(f, 'signed'))}>Tải bản đã ký</button>}
            </div>
          ))}
          <ContractPreview row={row} shared invite={hash.slice(1, 65)} />
          {canSign && (
            <div id="signature-pad" tabIndex={-1} style={{ maxWidth: 420 }}>
              <h3>Chữ ký của bạn</h3>
              <p>Hãy đọc các PDF trước khi ký. Chữ ký sẽ được đặt vào tất cả vị trí của bạn.</p>
              <SignaturePicker options={options} choice={choice} onChange={setChoice} />
              <div className="bar">
                <button
                  className="primary"
                  disabled={!signature}
                  onClick={() =>
                    run(async () => {
                      await http.post(url, { strokes: signature.strokes }, { headers });
                      tell('Đã ghi nhận chữ ký của bạn.');
                      setRow((await http.get(url, { headers })).data);
                    })
                  }
                >
                  Xác nhận ký
                </button>
              </div>
            </div>
          )}
          {processing && (
            <div className="bar" style={{ marginTop: 20 }}>
              <button onClick={() => run(async () => setRow((await http.get(url, { headers })).data))}>
                Cập nhật trạng thái
              </button>
              {row.owner && row.parties.some((p) => !p.mine && !p.signed) && (
                <button
                  onClick={() =>
                    run(async () => {
                      const { data } = await http.post(url + '/resend');
                      tell(
                        data.failed
                          ? 'Chưa gửi được ' +
                              data.failed +
                              ' thư. Kiểm tra SMTP và địa chỉ HTTPS của ứng dụng.'
                          : 'Đã gửi lại ' + data.sent + ' lời mời. Hãy dùng liên kết mới nhất.',
                      );
                    })
                  }
                >
                  Gửi lại lời mời
                </button>
              )}
            </div>
          )}
        </fieldset>
      )}
    </section>
  );
}
