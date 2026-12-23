import Notifications from './components/Notifications';
import Profile from './pages/Profile';
import OwnedContract from './pages/OwnedContract';
import Signing from './pages/Signing';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import CreateContract from './pages/CreateContract';
import Login from './pages/Login';
import Register from './pages/Register';
import Records from './pages/Records';
import Dashboard from './pages/Dashboard';
import { useAuth } from './context/AuthContext';
export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard key="personal" />} />
          {user?.role === 'admin' && <Route path="/admin" element={<Dashboard key="admin" admin />} />}
          <Route path="/contracts/:id/sign" element={<OwnedContract key="owned" />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/sign/:id" element={<Signing />} />
          <Route path="/contracts/new" element={<CreateContract key="new" />} />
          <Route path="/contracts/:id/edit" element={<CreateContract key="edit" />} />
          {['contracts', 'invited', 'customers', 'signatures', 'tags'].map((n) => (
            <Route key={n} path={'/' + n} element={<Records key={n} kind={n} />} />
          ))}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
