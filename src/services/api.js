import axios from 'axios';
import { getWrmsPermissions } from '../utils/permissions';

const api = axios.create({
  // Sesuai dengan konfigurasi di .env Anda
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://hrmsapi.petrolum.cloud/api',
});

// Interceptor untuk menyisipkan token & filter scope unit/kompleks otomatis
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const method = String(config.method || 'get').toLowerCase();
    if (method === 'get') {
      const perms = getWrmsPermissions();
      const rawUrl = String(config.url || '');
      const cleanPath = rawUrl.replace(/^\/?api/, '');

      // 1. Filter otomatis berdasarkan Unit untuk UNIT_HEAD, QC_OFFICER, WEIGH_CLERK
      if (perms.scopedUnitId) {
        const unitScopedEndpoints = [
          '/warehouse-zones',
          '/stapels',
          '/cctv-cameras',
          '/stock-batches',
          '/inbound-orders',
          '/outbound-orders',
          '/stock-mutations',
          '/stock-opnames',
          '/bast-documents',
          '/activity-logs',
        ];

        if (unitScopedEndpoints.some((ep) => cleanPath.startsWith(ep))) {
          config.params = {
            warehouse_unit_id: perms.scopedUnitId,
            ...(config.params || {}),
          };
        }

        if (cleanPath === '/warehouse-units' || cleanPath === '/warehouse-units/') {
          config.params = {
            id: perms.scopedUnitId,
            ...(config.params || {}),
          };
        }
      }

      // 2. Filter otomatis berdasarkan Kompleks untuk COMPLEX_HEAD
      if (perms.scopedComplexId) {
        if (
          cleanPath === '/warehouse-complexes' ||
          cleanPath === '/warehouse-complexes/'
        ) {
          config.params = {
            id: perms.scopedComplexId,
            ...(config.params || {}),
          };
        }

        if (
          cleanPath.startsWith('/warehouse-units') ||
          cleanPath.startsWith('/cctv-cameras')
        ) {
          config.params = {
            complex_id: perms.scopedComplexId,
            ...(config.params || {}),
          };
        }

        const complexOpsEndpoints = [
          '/warehouse-zones',
          '/stapels',
          '/stock-batches',
          '/inbound-orders',
          '/outbound-orders',
          '/stock-mutations',
          '/stock-opnames',
          '/bast-documents',
          '/activity-logs',
        ];

        if (complexOpsEndpoints.some((ep) => cleanPath.startsWith(ep))) {
          config.params = {
            warehouse_complex_id: perms.scopedComplexId,
            ...(config.params || {}),
          };
        }
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Otomatis logout jika token expired / unauthorized (401)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.clear();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const getImageUrl = (path) => {
  if (!path) return '';
  let base = import.meta.env.VITE_API_BASE_URL || 'https://hrmsapi.petrolum.cloud/api';
  if (!base.startsWith('http')) base = `https://${base}`;
  base = base.replace(/\/api\/?$/, '');
  let safePath = path.replace(/^\/?api\//, '/');
  if (!safePath.startsWith('/')) safePath = `/${safePath}`;
  return `${base}${safePath}`;
};

export default api;