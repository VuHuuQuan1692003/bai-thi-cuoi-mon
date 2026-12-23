import Profile from './pages/Profile';
import Signing from './pages/Signing';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import CreateContract from './pages/CreateContract';
import Login from './pages/Login';
import Register from './pages/Register';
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
          <Route path="/profile" element={<Profile />} />
          <Route path="/sign/:id" element={<Signing />} />
          <Route path="/contracts/new" element={<CreateContract key="new" />} />
          <Route path="/contracts/:id/edit" element={<CreateContract key="edit" />} />
          {[
            'contracts',
            'invited',
            'customers',
            'signatures',
            'tags',
            ...(user?.role === 'admin' ? ['admin'] : []),
          ].map((n) => (
            <Route
              key={n}
              path={n === 'contracts' ? '/' : '/' + n}
              element={<Dashboard key={n} kind={n} />}
            />
          ))}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
