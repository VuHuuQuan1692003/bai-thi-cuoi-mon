import http from './http.js';

export const authApi = {
  register: (input) => http.post('/auth/register', input).then((r) => r.data),
  login: (input) => http.post('/auth/login', input).then((r) => r.data),
  me: () => http.get('/auth/me').then((r) => r.data.user),
};
