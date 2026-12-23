import { UserPlus } from 'lucide-react';
import { toast } from '../toast';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../api/http.js';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();

    setSubmitting(true);
    try {
      await register(form);
      navigate('/');
      toast.success('Đăng ký thành công.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="card auth" onSubmit={onSubmit}>
      <h1>Đăng ký</h1>

      <label>
        Tên
        <input name="name" value={form.name} onChange={onChange} required maxLength={100} autoFocus />
      </label>
      <label>
        Email
        <input name="email" type="email" value={form.email} onChange={onChange} required />
      </label>
      <label>
        Mật khẩu (8–72 ký tự)
        <input
          name="password"
          type="password"
          value={form.password}
          onChange={onChange}
          required
          minLength={8}
          maxLength={72}
        />
      </label>
      <button type="submit" disabled={submitting}>
        <UserPlus size={17} aria-hidden="true" />
        {submitting ? 'Đang tạo...' : 'Tạo tài khoản'}
      </button>
      <p className="muted">
        Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
      </p>
    </form>
  );
}
