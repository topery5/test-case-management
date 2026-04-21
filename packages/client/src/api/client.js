import axios from 'axios';

const api = axios.create({
  baseURL: window.__QAHIVE_API_BASE__ || '/api',
  timeout: 15000,
});

// Request interceptor
api.interceptors.request.use((config) => {
  const stored = localStorage.getItem('tcm-auth');
  if (stored) {
    try {
      const { state } = JSON.parse(stored);
      if (state?.accessToken) {
        config.headers['Authorization'] = `Bearer ${state.accessToken}`;
      }
    } catch {}
  }
  return config;
});

// Response interceptor - handle 401 with token refresh
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && error.response?.data?.code === 'TOKEN_EXPIRED' && !original._retry) {
      original._retry = true;
      try {
        const stored = localStorage.getItem('tcm-auth');
        const { state } = JSON.parse(stored);
        const { data } = await axios.post((window.__QAHIVE_API_BASE__ || '/api') + '/auth/refresh', { refreshToken: state.refreshToken });
        const newToken = data.accessToken;
        original.headers['Authorization'] = `Bearer ${newToken}`;
        // Update stored tokens
        const newState = { ...state, accessToken: data.accessToken, refreshToken: data.refreshToken };
        localStorage.setItem('tcm-auth', JSON.stringify({ state: newState }));
        return api(original);
      } catch {
        localStorage.removeItem('tcm-auth');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
