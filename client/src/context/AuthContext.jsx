import { toast } from '../toast';
import { useNavigate } from 'react-router-dom';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi } from '../api/auth.js';
import { errorMessage, TOKEN_KEY } from '../api/http.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    authApi
      .me()
      .then(setUser)
      .catch((err) => {
        // chỉ xoá token khi server nói rõ token không hợp lệ; lỗi mạng/503 giữ nguyên để thử lại
        if (err.response?.status === 401) localStorage.removeItem(TOKEN_KEY);
        else toast.error(errorMessage(err));
      })
      .finally(() => setLoading(false));
  }, []);

  const accept = useCallback(({ user: u, token }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
  }, []);

  const login = useCallback(async (input) => accept(await authApi.login(input)), [accept]);
  const register = useCallback(async (input) => accept(await authApi.register(input)), [accept]);
  const logout = useCallback(
    (message) => {
      toast.success(typeof message === 'string' ? message : 'Đã đăng xuất.');
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      navigate('/login', { replace: true });
    },
    [navigate],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateProfile: (data) => setUser((old) => ({ ...old, ...data })),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>');
  return ctx;
}
