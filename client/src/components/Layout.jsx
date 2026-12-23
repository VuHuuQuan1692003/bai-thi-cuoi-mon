import { NotificationBell, NotificationProvider } from './Notifications';
import {
  LayoutDashboard,
  Inbox,
  LogOut,
  FileSignature,
  CircleUserRound,
  ChevronDown,
  Files,
  Users,
  Signature,
  Tags,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <NotificationProvider key={user.id}>
      <header>
        <nav>
          <strong>
            <FileSignature size={17} aria-hidden="true" />
            InkFlow
          </strong>
          <NavLink to="/dashboard">
            <LayoutDashboard size={17} />
            Dashboard
          </NavLink>
          <NavLink to="/contracts">
            <Files size={17} aria-hidden="true" />
            Hợp đồng của tôi
          </NavLink>
          <NavLink to="/invited">
            <Inbox size={17} />
            Hợp đồng được mời ký
          </NavLink>
          <NavLink to="/customers">
            <Users size={17} aria-hidden="true" />
            Khách hàng
          </NavLink>
          <NavLink to="/signatures">
            <Signature size={17} aria-hidden="true" />
            Chữ ký
          </NavLink>
          <NavLink to="/tags">
            <Tags size={17} aria-hidden="true" />
            Nhãn
          </NavLink>
          {user.role === 'admin' && (
            <NavLink to="/admin">
              <ShieldCheck size={17} aria-hidden="true" />
              Quản trị
            </NavLink>
          )}
          <NotificationBell />
          <details>
            <summary>
              <CircleUserRound size={17} aria-hidden="true" />
              {user.name}
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <section>
              {user.email} · {user.role}
              <NavLink to="/profile">
                <UserRound size={17} aria-hidden="true" />
                Hồ sơ cá nhân
              </NavLink>
              <button onClick={logout}>
                <LogOut size={17} aria-hidden="true" />
                Đăng xuất
              </button>
            </section>
          </details>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </NotificationProvider>
  );
}
