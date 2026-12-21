import http from './http';
export default (n) => ({
  list: async (params) => (await http.get('/' + n, { params })).data,
  get: async (id) => (await http.get('/' + n + '/' + id)).data,
  save: (id, data) => (id ? http.put('/' + n + '/' + id, data) : http.post('/' + n, data)),
  remove: (id) => http.delete('/' + n + '/' + id),
});
