import resource from './resource';
import http from './http';
export default {
  ...resource('signatures'),
  choices: async () => (await http.get('/signatures/choices/all')).data,
  setDefault: (id) => http.put('/signatures/' + id + '/default'),
};
