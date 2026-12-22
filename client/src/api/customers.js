import resource from './resource';
import http from './http';
export default resource('customers');
export const partners = async () => (await http.get('/partners')).data;
