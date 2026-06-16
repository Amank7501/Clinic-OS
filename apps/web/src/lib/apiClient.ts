import axios, { AxiosError } from 'axios';
import { useAuthStore } from '@/stores/authStore';
import { useClinicStore } from '@/stores/clinicStore';

// Use the Next.js rewrite proxy (defined in next.config.mjs).
// This keeps all requests same-origin (localhost:3001) regardless of environment.
// The proxy forwards /api/v1/* to the actual backend.
const BASE_URL = '/api/v1';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15000,
});

// ─── Request: inject auth + clinic headers ────────────────────
apiClient.interceptors.request.use(
  (config) => {
    const { accessToken } = useAuthStore.getState();
    const { activeClinicId, jwtToken } = useClinicStore.getState();

    const token = accessToken || jwtToken;
    if (token) config.headers['Authorization'] = `Bearer ${token}`;
    if (activeClinicId) config.headers['X-Clinic-Id'] = activeClinicId;

    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response: handle 401 with silent refresh ─────────────────
apiClient.interceptors.response.use(
  (response) => {
    // Automatically unwrap the standard NestJS ApiResponse wrapper
    if (response.data && typeof response.data === 'object' && 'success' in response.data) {
      return response.data.data;
    }
    return response.data;
  },
  async (error: AxiosError & { config: any }) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshRes = await axios.post<any>(
          `${BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const newToken = refreshRes.data?.data?.accessToken || refreshRes.data?.accessToken;

        useAuthStore.setState({ accessToken: newToken });
        useClinicStore.getState().setAuthContext(newToken);

        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return axios(originalRequest).then((r) => r.data);
      } catch {
        useAuthStore.getState().logout();
        useClinicStore.getState().clearState();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

// ─── Typed helpers ────────────────────────────────────────────
export const api = {
  get: <T>(url: string, params?: object) =>
    apiClient.get<never, T>(url, { params }),
  post: <T>(url: string, data?: unknown) =>
    apiClient.post<never, T>(url, data),
  patch: <T>(url: string, data?: unknown) =>
    apiClient.patch<never, T>(url, data),
  put: <T>(url: string, data?: unknown) =>
    apiClient.put<never, T>(url, data),
  delete: <T>(url: string) => apiClient.delete<never, T>(url),
};
