import axios from 'axios';
const api = axios.create({ baseURL: '/api/', timeout: 12000 });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
export default api;
export const errorText = e => e.response?.data?.error || 'Cannot reach the server. Try again.';
