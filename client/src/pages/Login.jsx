import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/http.js';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form);
      navigate('/');
    } catch (err) {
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
        Mật khẩu
        <input name="password" type="password" value={form.password} onChange={onChange} required />
      </label>
      <button type="submit" disabled={submitting}>
        {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
      </button>
      <p className="muted">
        Chưa có tài khoản? <Link to="/register">Đăng ký</Link>
      </p>
    </form>
  );
}
