import { toast } from '../toast';
import resource from './resource';
import http from './http';
export default {
  ...resource('contracts'),
  stats: async (global) => (await http.get('/contracts/stats/' + (global ? 'all' : 'me'))).data,
  transition: (id, status, reason) => http.patch(`/contracts/${id}/status`, { status, reason }),
  sign: (id, signatures) => http.post('/contracts/' + id + '/sign', { signatures, consent: true }),
  async original(id, file) {
    const { data } = await http.get('/contracts/' + id + '/files/' + file.id + '/original', {
      responseType: 'blob',
    });
    return new File([data], file.name, { type: 'application/pdf' });
  },
  async download(id, file, version) {
    try {
      const { data } = await http.get('/contracts/' + id + '/files/' + file.id + '/' + version, {
        responseType: 'blob',
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data);
      a.download = (version === 'signed' ? 'Da-ky-' : '') + file.name;
      a.click();
      toast.success('Đã bắt đầu tải PDF.');
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      if (e.response?.data instanceof Blob) e.response.data = JSON.parse(await e.response.data.text());
      throw e;
    }
  },
};
