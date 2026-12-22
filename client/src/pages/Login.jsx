import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/http.js';

export default function Login() {
  const { user, login } = useAuth();
  const { state, search, hash } = useLocation();
  const { id, invite } = state || {};
  const [activate, setActivate] = useState(Boolean(state?.activate));
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" state={invite ? { id, invite } : null} replace />;
  if (search || hash) return <Navigate to="/login" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ ...form, invite, newPassword: activate ? form.newPassword : undefined });
    } catch (err) {
      if (err.response?.data?.error?.code === 'ACTIVATE') setActivate(true);
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="card auth" onSubmit={onSubmit}>
      <h1>Đăng nhập</h1>
      {error && <p className="error">{error}</p>}
      <label>
        Email
        <input name="email" type="email" value={form.email} onChange={onChange} required autoFocus />
      </label>
      <label>
        {activate ? 'Mật khẩu tạm' : 'Mật khẩu'}
        <input name="password" type="password" value={form.password} onChange={onChange} required />
      </label>
      {invite && (
        <p>
          Đăng nhập bằng email nhận lời mời, sau đó chọn “Mở hợp đồng” trên Dashboard. Nếu đây là lần đầu, hãy
          dùng mật khẩu tạm trong thư.
        </p>
      )}
      {invite && (
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={activate}
            onChange={(e) => setActivate(e.target.checked)}
          />{' '}
          Kích hoạt tài khoản bằng mật khẩu tạm
        </label>
      )}
      {invite && activate && (
        <label>
          Mật khẩu mới (8–72 ký tự)
          <input
            type="password"
            name="newPassword"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            onChange={onChange}
          />
        </label>
      )}
      <button type="submit" disabled={submitting}>
        {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
      </button>
      <p className="muted">
        Chưa có tài khoản? <Link to="/register">Đăng ký</Link>
      </p>
    </form>
  );
}
