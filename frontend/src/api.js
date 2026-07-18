import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

export default api;

export function errorMessage(err, fallback = 'Ocurrió un error inesperado.') {
  return err?.response?.data?.error || fallback;
}
