import axios from 'axios';

export const TOKEN_KEY = 'token';

const http = axios.create({ baseURL: '/api' });

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const onAuthPage = ['/login', '/register'].includes(window.location.pathname);
    if (err.response?.status === 401 && !onAuthPage) {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.setItem('inkflow.expired', '1');
      window.location.replace('/login');
    }
    return Promise.reject(err);
  },
);

/** Lấy thông báo lỗi thân thiện từ response của server. */
export function errorMessage(err) {
  const fromServer = err.response?.data?.error;
  if (fromServer?.details?.length) return fromServer.details.map((d) => d.message).join('; ');
  if (fromServer?.message) return fromServer.message;
  return err.request ? 'Không kết nối được máy chủ' : err.message;
}

export default http;
