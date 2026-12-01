import axios from 'axios';
import { useAuthStore, AUTH_STORAGE_KEY } from '@/stores/authStore';
import { useFeatureStore } from '@/stores/featureStore';
import { isFeatureLockedError, lockedFeatureCode, isPasswordChangeRequired } from '@/lib/errors';
import { numberifyIds } from '@/lib/ids';

export const LOGIN_MESSAGE_KEY = 'ezehub-login-message';

/** End the session and show a message on the login page. */
export function endSession(message) {
  if (message) sessionStorage.setItem(LOGIN_MESSAGE_KEY, message);
  useAuthStore.getState().logout();
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// Single-flight refresh mutex so concurrent 401s never race and revoke each other's refresh token.
let refreshPromise = null;

function parseJwtExp(token) {
  try {
    const [, payload] = token.split('.');
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

function readLatestPersistedTokens() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw)?.state;
    return state?.refreshToken ? state : null;
  } catch {
    return null;
  }
}

export async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  const persisted = readLatestPersistedTokens();
  const storeState = useAuthStore.getState();
  const refreshToken = persisted?.refreshToken || storeState.refreshToken;
  if (!refreshToken) return null;

  // If another tab already rotated the accessToken, adopt it immediately
  if (persisted?.accessToken && persisted.accessToken !== storeState.accessToken) {
    const exp = parseJwtExp(persisted.accessToken);
    if (!exp || exp - Date.now() > 60_000) {
      storeState.setTokens(persisted.accessToken, persisted.refreshToken);
      return persisted.accessToken;
    }
  }

  refreshPromise = axios
    .post(`${API_BASE}/auth/refresh`, { refreshToken }, { timeout: 60000 })
    .then(({ data }) => {
      const nextAccess = data?.data?.accessToken;
      const nextRefresh = data?.data?.refreshToken;
      if (!nextAccess) throw new Error('Missing access token');
      useAuthStore.getState().setTokens(nextAccess, nextRefresh || refreshToken);
      return nextAccess;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

/** Silently refresh only when the current access token is missing or expires within 5 minutes. */
export async function ensureFreshSession() {
  const { accessToken, refreshToken } = useAuthStore.getState();
  if (!refreshToken) return null;
  const exp = accessToken ? parseJwtExp(accessToken) : null;
  if (!exp || exp - Date.now() < 300_000) {
    return refreshAccessToken();
  }
  return accessToken;
}

api.interceptors.request.use(async (config) => {
  let token = useAuthStore.getState().accessToken;
  const isAuthCall = /\/auth\/(login|refresh|platform\/login|tenant\/login)/.test(config?.url || '');
  if (token && !isAuthCall) {
    const exp = parseJwtExp(token);
    // Proactively refresh if token expires within 60 seconds
    if (exp && exp - Date.now() < 60_000) {
      try {
        const refreshed = await refreshAccessToken();
        if (refreshed) token = refreshed;
      } catch {
        // Let response interceptor handle 401 if refresh fails
      }
    }
  }
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Ids are numbers now: numeric strings under id keys (buildingId, itemIds[] ...) go out as numbers.
  if (config.data && typeof config.data === 'object' && !(config.data instanceof FormData) && !(config.data instanceof Blob)) {
    config.data = numberifyIds(config.data);
  }
  return config;
});

/** Reload the enabled feature list from the profile endpoint (tenant users only). */
export async function refreshEnabledFeatures() {
  const { user } = useAuthStore.getState();
  if (!user || user.scope === 'PLATFORM') return;
  try {
    const { data } = await api.get('/auth/profile');
    const list = data?.data?.enabledFeatures;
    if (Array.isArray(list)) useAuthStore.getState().setEnabledFeatures(list);
    useFeatureStore.getState().setStatus('loaded');
  } catch {
    useFeatureStore.getState().setStatus('error');
  }
}

/** Reload the signed-in platform employee (permissions, role, mustChangePassword) from the profile. */
export async function refreshPlatformProfile() {
  const { user } = useAuthStore.getState();
  if (!user || user.scope !== 'PLATFORM') return;
  try {
    const { data } = await api.get('/auth/profile');
    const p = data?.data || {};
    const patch = {};
    ['permissions', 'role', 'employeeCode', 'department', 'designation', 'employeeStatus', 'mustChangePassword', 'firstName', 'lastName'].forEach((k) => { if (p[k] !== undefined) patch[k] = p[k]; });
    useAuthStore.getState().updateUser(patch);
  } catch { /* a 401 here already ends the session */ }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    // Global handler: a feature that is not enabled for this tenant.
    if (isFeatureLockedError(error)) {
      const code = lockedFeatureCode(error);
      if (useAuthStore.getState().user?.scope !== 'PLATFORM') {
        useFeatureStore.getState().setLocked(code);
        // The cached list is stale: reload it so menus lock themselves.
        const current = useAuthStore.getState().user?.enabledFeatures;
        if (Array.isArray(current) && code && current.includes(code)) {
          useAuthStore.getState().setEnabledFeatures(current.filter((c) => c !== code));
        }
        refreshEnabledFeatures();
      }
      return Promise.reject(error);
    }

    // Temporary password still in place: only the change-password screen may be used.
    if (isPasswordChangeRequired(error)) {
      useAuthStore.getState().updateUser({ mustChangePassword: true });
      return Promise.reject(error);
    }

    const isAuthCall = /\/auth\/(login|refresh|platform\/login|tenant\/login)/.test(original?.url || '');
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        const nextAccess = await refreshAccessToken();
        if (!nextAccess) {
          endSession('Your session has ended. Please sign in again.');
          return Promise.reject(error);
        }
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${nextAccess}`;
        return api(original);
      } catch (refreshErr) {
        // Never force logout on transient network/timeout/5xx errors (e.g. Render cold start)
        const status = refreshErr?.response?.status;
        if (status === 401 || status === 403) {
          // Check once more if another tab already saved a fresh token
          const newer = readLatestPersistedTokens();
          if (newer?.accessToken && newer.refreshToken && newer.refreshToken !== useAuthStore.getState().refreshToken) {
            useAuthStore.getState().setTokens(newer.accessToken, newer.refreshToken);
            original.headers = original.headers || {};
            original.headers.Authorization = `Bearer ${newer.accessToken}`;
            return api(original);
          }
          endSession('Your session has ended. Please sign in again.');
        }
      }
    } else if (error.response?.status === 401 && original?._retry && !isAuthCall) {
      endSession(error.response?.data?.message || 'Your session has ended. Please sign in again.');
    }
    return Promise.reject(error);
  }
);

export default api;
