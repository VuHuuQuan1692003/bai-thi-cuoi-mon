import { Save, KeyRound } from 'lucide-react';
import { toast } from '../toast';
import { useState } from 'react';
import http, { errorMessage } from '../api/http';
import { useAuth } from '../context/AuthContext';
export default function Profile() {
  const { user, logout, updateProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  async function save(e, kind) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);

    try {
      await http.put('/users/me/' + kind, data);
      if (kind === 'password') logout('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
      else {
        updateProfile(data);
        toast.success('Đã cập nhật hồ sơ.');
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Hồ sơ cá nhân</h1>
      <p>{user.email}</p>

      <form className="card" onSubmit={(e) => save(e, 'profile')}>
        <fieldset disabled={busy}>
          {Object.entries({
            name: 'Họ tên',
            phone: 'Điện thoại',
            company: 'Doanh nghiệp',
            tax_code: 'Mã số thuế',
            position: 'Chức vụ',
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                name={k}
                defaultValue={user[k] || ''}
                required={k === 'name'}
                maxLength={{ phone: 24, company: 150, tax_code: 32 }[k] || 100}
              />
            </label>
          ))}
          <button className="primary">
            <Save size={17} aria-hidden="true" />
            Lưu hồ sơ
          </button>
        </fieldset>
      </form>
      <form className="card" onSubmit={(e) => save(e, 'password')}>
        <fieldset disabled={busy}>
          <h2>Đổi mật khẩu</h2>
          <label>
            Mật khẩu hiện tại
            <input type="password" required autoComplete="current-password" name="current" />
          </label>
          <label>
            Mật khẩu mới
            <input
              type="password"
              minLength={8}
              maxLength={72}
              required
              autoComplete="new-password"
              name="password"
            />
          </label>
          <button>
            <KeyRound size={17} aria-hidden="true" />
            Đổi mật khẩu và đăng xuất mọi thiết bị
          </button>
        </fieldset>
      </form>
    </>
  );
}
