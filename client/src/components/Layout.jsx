import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header>
        <nav>
          <strong>◩ InkFlow</strong>
          <NavLink to="/">Hợp đồng</NavLink>
          <NavLink to="/customers">Khách hàng</NavLink>
          <NavLink to="/signatures">Chữ ký</NavLink>
          <NavLink to="/tags">Nhãn</NavLink>
          {user.role === 'admin' && <NavLink to="/admin">Quản trị</NavLink>}
          <details>
            <summary>{user.name}</summary>
            <section>
              {user.email} · {user.role}
              <NavLink to="/profile">Hồ sơ cá nhân</NavLink>
              <button onClick={logout}>Đăng xuất</button>
            </section>
          </details>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
