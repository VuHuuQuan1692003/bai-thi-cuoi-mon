import {
  RefreshCw,
  Trash2,
  UserPlus,
  MapPin,
  Plus,
  FileText,
  X,
  Save,
  Send,
  ArrowLeft,
  Upload,
} from 'lucide-react';
import { toast } from '../toast';
import customers, { partners } from '../api/customers';
import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import contracts from '../api/contracts';
import { errorMessage } from '../api/http';
import Editor, { Choices, money } from '../components/Editor';
import PdfBoard, { tone } from '../components/PdfBoard';
import './create.css';
const key = () => crypto.randomUUID();
const party = (user) => ({
  key: key(),
  name: user?.name || '',
  signer: user?.name || '',
  source: user ? { type: 'user', id: user.id } : undefined,
});
export default function CreateContract() {
  const { id } = useParams();
  const [draft, setDraft] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    if (!id) return;
    let live = true;
    async function restore() {
      if (!/^\d+$/.test(id)) throw Error('Mã định danh không hợp lệ');
      const row = await contracts.get(id);
      if (row.status !== 'draft') throw Error('Không thể chỉnh sửa hợp đồng ở trạng thái này.');
      const parties = row.parties?.map((p) => ({ ...p, key: key() }));
      const files = await Promise.all(
        row.files.map(async (f) => ({ key: key(), data: await contracts.original(id, f) })),
      );
      const marks = row.files.flatMap((f, i) =>
        (f.placements || []).map((m) => ({
          ...m,
          key: key(),
          file: files[i].key,
          party: parties[m.party].key,
        })),
      );
      if (live) setDraft({ row, files, marks, parties });
    }
    setLoadFailed(false);
    restore().catch((e) => {
      if (live) {
        setLoadFailed(true);
        toast.error(errorMessage(e));
      }
    });
    return () => {
      live = false;
    };
  }, [id]);
  if (id && String(draft?.row.id) !== id)
    return (
      <>
        <Link to="/contracts">
          <ArrowLeft size={17} aria-hidden="true" />
          Hợp đồng
        </Link>
        {loadFailed ? (
          <button onClick={() => window.location.reload()}>
            <RefreshCw size={17} aria-hidden="true" />
            Thử lại
          </button>
        ) : (
          <p>Đang tải hợp đồng và các tệp PDF…</p>
        )}
      </>
    );
  return <ContractForm key={id || 'new'} draft={id ? draft : null} />;
}
function ContractForm({ draft }) {
  const row = draft?.row;
  const navigate = useNavigate(),
    { user } = useAuth();
  const [directory, setDirectory] = useState({ customers: [], users: [] });
  const [adding, setAdding] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    partners()
      .then((data) => {
        if (live) setDirectory(data);
      })
      .catch((e) => live && toast.error(errorMessage(e)));
    return () => {
      live = false;
    };
  }, []);
  function currentSource(p) {
    if (!p.source) return '';
    const { type, id } = p.source;
    const list = type === 'user' ? directory.users : directory.customers;
    const entry = list.find((item) => item.id === id);
    return entry && entry.name === p.name && (entry.signer || entry.name) === p.signer
      ? type + ':' + id
      : 'stale';
  }
  function pickPartner(target, value, list = directory) {
    const [type, id] = value.split(':');
    const item = (type === 'user' ? list.users : list.customers).find((x) => x.id === Number(id));
    setParties((current) =>
      current.map((p) =>
        p.key === target
          ? {
              ...p,
              name: item?.name || '',
              signer: item?.signer || item?.name || '',
              source: item ? { type, id: item.id } : undefined,
            }
          : p,
      ),
    );
  }
  async function saveCustomer(task) {
    setSaving(true);
    try {
      await task();
      toast.success('Đã thêm khách hàng.');
      setAdding(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  const [requestId] = useState(key);
  const [parties, setParties] = useState(
    () => draft?.parties ?? (row ? [party(user)] : [party(user), party()]),
  );
  const [active, select] = useState(parties[0].key);
  const [files, setFiles] = useState(draft?.files || []),
    [file, open] = useState(files[0]),
    [page, setPage] = useState(1);
  const [marks, mark] = useState(draft?.marks || []),
    [tags, choose] = useState(row?.tags || []);
  const [price, setPrice] = useState(row?.unit_price ?? null),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (row) return;
    contracts
      .stats(false)
      .then((d) => setPrice(d.price))
      .catch((e) => toast.error(errorMessage(e)));
  }, [row]);
  function switchFile(item) {
    open(item);
    setPage(1);
  }
  function addFiles(e) {
    const items = [...e.target.files];
    e.target.value = '';
    if (!items.length) return;
    if (
      items.length + files.length > 5 ||
      items.some((f) => !f.size || f.size > 5242880 || !f.name.toLowerCase().endsWith('.pdf'))
    )
      return toast.error('Chọn tối đa 5 PDF, mỗi tệp không quá 5 MB.');
    const next = items.map((data) => ({ key: key(), data }));
    setFiles([...files, ...next]);
    switchFile(next[0]);
  }
  function deleteFile(item) {
    const next = files.filter((f) => f !== item);
    if (file === item) switchFile(next[0]);
    setFiles(next);
    mark(marks.filter((m) => m.file !== item.key));
  }
  function deleteParty(p) {
    const next = parties.filter((t) => t !== p);
    if (active === p.key) select(next[0].key);
    setParties(next);
    mark(marks.filter((m) => m.party !== p.key));
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const isDraft = e.nativeEvent.submitter?.value === 'draft';
    if (parties.some((p) => currentSource(p) === 'stale'))
      return toast.error('Hãy chọn lại đối tác đã thay đổi hoặc không còn trong danh sách.');
    if (!isDraft) {
      if (parties.some((p) => !p.source))
        return toast.error(
          'Hãy chọn tài khoản hoặc khách hàng cho từng bên. Chỉ bản nháp cho phép nhập thủ công.',
        );
      if (!files.length) return toast.error('Hãy chọn PDF.');
      if (files.some((f) => !marks.some((m) => m.file === f.key)))
        return toast.error('Mỗi PDF cần ít nhất một chân ký.');
      if (parties.some((p) => !marks.some((m) => m.party === p.key)))
        return toast.error('Hãy đặt ít nhất một chân ký cho từng bên.');
    }
    const data = new FormData(e.currentTarget);
    if (data.get('deadline')) data.set('deadline', new Date(data.get('deadline')).toISOString());
    else data.delete('deadline');
    data.set('status', isDraft ? 'draft' : 'processing');
    if (row) data.set('originalIds', JSON.stringify(row.files.map((f) => f.id)));
    else data.set('requestId', requestId);
    data.set(
      'parties',
      JSON.stringify(parties.map(({ name, signer, source }) => ({ name, signer, source }))),
    );
    data.set(
      'placements',
      JSON.stringify(
        marks.map((m) => ({
          x: m.x,
          y: m.y,
          page: m.page,
          file: files.findIndex((f) => f.key === m.file),
          party: parties.findIndex((p) => p.key === m.party),
        })),
      ),
    );
    files.forEach((f) => data.append('files', f.data));
    tags.forEach((t) => data.append('tags', t));
    wait(true);

    try {
      const { data: result } = await contracts.save(row?.id, data);
      const notify = result.savedDraft || result.delivery?.failed ? toast.warning : toast.success;
      notify(
        (result.savedDraft
          ? 'Bên ' +
            result.activationRequired.map((i) => String.fromCharCode(65 + i)).join(', ') +
            ' cần email kích hoạt. Để ký nội bộ, hãy chọn tài khoản đã kích hoạt. Đã lưu nháp miễn phí · '
          : isDraft
            ? 'Đã lưu nháp '
            : 'Đã bắt đầu luồng ký cho hợp đồng ') +
          data.get('code') +
          (result.internal ? ' · Đã mời ' + result.internal + ' người ký trong hệ thống.' : '') +
          (result.delivery?.failed
            ? ' · Chưa gửi được đầy đủ email. Mở Xem và ký để gửi lại.'
            : result.delivery?.sent
              ? ' · Đã gửi ' + result.delivery.sent + ' email mời ký.'
              : ''),
      );
      navigate('/contracts', { replace: true });
    } catch (e) {
      toast.error(
        e.response?.data?.error?.code === 'DUPLICATE'
          ? 'Mã hợp đồng hoặc yêu cầu đã tồn tại.'
          : errorMessage(e),
      );
      wait(false);
    }
  }
  return (
    <>
      <form className="create" onSubmit={submit}>
        <Link to="/contracts">
          <ArrowLeft size={17} aria-hidden="true" />
          Hợp đồng
        </Link>
        <h1>{row ? 'Sửa bản nháp' : 'Tạo hợp đồng'}</h1>
        {row && !row.parties && (
          <p>
            Hợp đồng cũ chưa có thông tin bên ký. Hãy bổ sung các trường còn trống và đặt chân ký trên PDF
            trước khi lưu.
          </p>
        )}
        <fieldset disabled={busy}>
          <section className="card meta">
            <label>
              Hạn ký (giờ địa phương · {Intl.DateTimeFormat().resolvedOptions().timeZone})
              <input
                type="datetime-local"
                name="deadline"
                defaultValue={
                  row?.deadline
                    ? new Date(Date.parse(row.deadline) - new Date(row.deadline).getTimezoneOffset() * 60000)
                        .toISOString()
                        .slice(0, 16)
                    : ''
                }
              />
            </label>
            <label>
              Mã hợp đồng
              <input
                defaultValue={row?.code ?? ''}
                name="code"
                required
                maxLength={64}
                placeholder="HD-2026-001"
              />
            </label>
            <label>
              Tên hợp đồng
              <input
                defaultValue={row?.name}
                name="name"
                required
                maxLength={120}
                placeholder="Nhập tên hợp đồng"
              />
            </label>
            <label>
              Loại hợp đồng
              <input
                defaultValue={row?.contract_type ?? ''}
                list="types"
                name="contractType"
                required
                maxLength={80}
                placeholder="Chọn hoặc nhập loại"
              />
            </label>
            <datalist id="types">
              {['Dịch vụ', 'Lao động', 'Mua bán', 'Thuê tài sản', 'Hợp tác', 'Văn bản khác'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </datalist>
          </section>
          <div className="workspace">
            <aside className="card">
              <h3>Các bên ký kết hợp đồng/văn bản</h3>
              {parties.map((p, i) => (
                <section
                  key={p.key}
                  className={'branch ' + (p.key === active ? 'chosen' : '')}
                  style={{ '--tone': tone(i) }}
                  onFocus={() => select(p.key)}
                >
                  <div className="bar">
                    <strong>Bên {String.fromCharCode(65 + i)}</strong>
                    {parties.length > 1 && (
                      <button
                        type="button"
                        className="danger"
                        onClick={() => deleteParty(p)}
                        data-icon-only=""
                        title="Xóa bên ký"
                        aria-label="Xóa bên ký"
                      >
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <label>
                    Chọn đối tác
                    <select value={currentSource(p)} onChange={(e) => pickPartner(p.key, e.target.value)}>
                      <option value="">Nhập thủ công (chỉ lưu nháp)</option>
                      {currentSource(p) === 'stale' && (
                        <option disabled value="stale">
                          Chọn lại đối tác
                        </option>
                      )}
                      <optgroup label="Khách hàng">
                        {directory.customers.map((c) => (
                          <option key={c.id} value={'customer:' + c.id}>
                            {c.name} · {c.signer} (#{c.id})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Người dùng">
                        {directory.users.map((u) => (
                          <option key={u.id} value={'user:' + u.id}>
                            {u.name} {u.id === user.id ? '(Bạn)' : '#' + u.id}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAdding(p.key);
                    }}
                  >
                    <UserPlus size={17} aria-hidden="true" />
                    Thêm khách hàng
                  </button>
                  {p.source?.type === 'customer' && (
                    <small>
                      {directory.customers.find((c) => c.id === p.source.id)?.email ||
                        'Thiếu email nhận lời mời'}
                    </small>
                  )}
                  {['name', 'signer'].map((k, j) => (
                    <input
                      key={k}
                      required
                      maxLength={100}
                      placeholder={j ? 'Họ tên người ký' : 'Tên tổ chức / cá nhân'}
                      aria-label={(j ? 'Người ký ' : 'Tên bên ') + (i + 1)}
                      readOnly={!!p.source}
                      value={p[k]}
                      onChange={(e) =>
                        setParties(parties.map((t) => (t === p ? { ...p, [k]: e.target.value } : t)))
                      }
                    />
                  ))}
                  <button
                    className="leaf"
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      select(p.key);
                      e.dataTransfer.setData('application/inkflow', p.key);
                    }}
                    onClick={() => select(p.key)}
                  >
                    <MapPin size={17} aria-hidden="true" />
                    {p.signer || 'Chọn chân ký'} · {marks.filter((m) => m.party === p.key).length} vị trí
                  </button>
                </section>
              ))}
              <button
                type="button"
                disabled={parties.length >= 12}
                onClick={() => {
                  const p = party();
                  setParties([...parties, p]);
                  select(p.key);
                }}
              >
                <Plus size={17} aria-hidden="true" />
                Thêm bên ký
              </button>
              <details>
                <summary>Nhãn ({tags.length})</summary>
                <Choices selected={tags} choose={choose} />
              </details>
            </aside>
            <section className="card viewer">
              <div className="bar">
                <h3>Tài liệu PDF</h3>
                <label className="upload">
                  <Upload size={17} aria-hidden="true" />
                  Chọn file PDF
                  <input type="file" multiple accept=".pdf" onChange={addFiles} />
                </label>
              </div>
              <small>Tối đa 5 tệp · 5 MB mỗi tệp</small>
              {files.map((f) => (
                <div className="fileRow" key={f.key}>
                  <button type="button" className={f === file ? 'current' : ''} onClick={() => switchFile(f)}>
                    <FileText size={17} aria-hidden="true" />
                    {f.data.name} · {marks.filter((m) => m.file === f.key).length} chân ký
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteFile(f)}
                    data-icon-only=""
                    title="Bỏ file"
                    aria-label="Bỏ file"
                  >
                    <X size={17} aria-hidden="true" />
                  </button>
                </div>
              ))}
              {!file ? (
                <div className="blank">
                  <b>PDF</b>
                  <h3>Chưa có tài liệu</h3>Chọn tệp để xem và đặt chân ký.
                </div>
              ) : (
                <>
                  <p>
                    Đang chọn{' '}
                    <strong>
                      Bên {String.fromCharCode(65 + parties.findIndex((p) => p.key === active))}
                    </strong>
                    . Nhấn lên trang để đặt chân ký hoặc kéo người ký vào PDF. Kéo khung để di chuyển.
                  </p>
                  <PdfBoard
                    key={file.key}
                    file={file.data}
                    {...{ page, setPage, parties, active }}
                    marks={marks.filter((m) => m.file === file.key && m.page === page)}
                    place={(pos) => {
                      if (!busy && marks.length < 200)
                        mark([...marks, { ...pos, key: key(), file: file.key, page }]);
                    }}
                    move={(id, pos) =>
                      !busy && mark((old) => old.map((m) => (m.key === id ? { ...m, ...pos } : m)))
                    }
                    remove={(id) => mark(marks.filter((m) => m.key !== id))}
                  />
                </>
              )}
            </section>
          </div>
          <div className="card checkout bar">
            <div>
              {files.length} PDF · {marks.length} chân ký{' '}
              <strong>{price ? money(price * files.length) : 'Đang tải phí…'}</strong>
              <small>
                Tài khoản đã kích hoạt nhận lời mời trong mục Hợp đồng được mời ký. Người mới cần email kích
                hoạt. Lưu nháp miễn phí. Phí được ghi nhận khi bắt đầu tự ký hoặc gửi đủ lời mời. Sau khi bắt
                đầu ký, bạn không thể sửa nội dung.
              </small>
            </div>
            <button type="submit" formNoValidate value="draft">
              <Save size={17} aria-hidden="true" />
              Lưu nháp
            </button>
            <button type="submit" value="processing" className="primary" disabled={!price}>
              <Send size={17} aria-hidden="true" />
              {busy ? 'Đang lưu…' : 'Thực hiện luồng ký'}
            </button>
          </div>
        </fieldset>
      </form>
      {adding && (
        <Editor
          kind="customers"
          row={{}}
          busy={saving}

          close={() => setAdding(null)}
          run={saveCustomer}
          api={{
            save: async (_, data) => {
              const {
                data: { id },
              } = await customers.save(null, data);
              const item = { id, name: data.name.trim(), signer: data.signer.trim(), email: data.email };
              const list = { ...directory, customers: [item, ...directory.customers] };
              setDirectory(list);
              pickPartner(adding, 'customer:' + id, list);
            },
          }}
        />
      )}
    </>
  );
}
