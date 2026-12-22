import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute() {
  const location = useLocation();
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Đang tải...</p>;
  if (!user) {
    const id = location.pathname.match(/^\/sign\/(\d+)$/)?.[1];
    const match = location.hash.match(/^#([a-f0-9]{64})(\.new)?$/);
    const state = id && match ? { id, invite: match[1], activate: Boolean(match[2]) } : null;
    return <Navigate to="/login" state={state} replace />;
  }
  return <Outlet />;
}
