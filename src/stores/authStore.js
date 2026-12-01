import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// v2: ids changed from long string ids to numbers. Tokens, users and ids saved under the old key are
// dropped, so everyone signs in once more.
export const AUTH_STORAGE_KEY = 'ezehub-auth-v2';
const LEGACY_AUTH_KEYS = ['ezehub-tenant-auth'];
if (typeof window !== 'undefined') {
  try {
    const hadLegacy = LEGACY_AUTH_KEYS.some((k) => localStorage.getItem(k) !== null);
    LEGACY_AUTH_KEYS.forEach((k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); });
    if (hadLegacy) sessionStorage.setItem('ezehub-login-message', 'EzeHub was updated. Please sign in again.');
  } catch { /* storage unavailable */ }
}

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      loginAt: null,
      setAuth: ({ user, accessToken, refreshToken }) =>
        set({ user, accessToken, refreshToken, loginAt: Date.now() }),
      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken, loginAt: Date.now() }),
      updateUser: (patch) => set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
      setEnabledFeatures: (enabledFeatures) =>
        set((s) => (s.user ? { user: { ...s.user, enabledFeatures } } : s)),
      logout: () => set({ user: null, accessToken: null, refreshToken: null, loginAt: null }),
      // Keep user logged in until manual sign out (no time-based auto-logout)
      checkSession: () => {},
    }),
    { name: AUTH_STORAGE_KEY, version: 2 }
  )
);

// Sync rotated tokens across browser tabs so one tab's refresh never invalidates another tab
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== AUTH_STORAGE_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue);
      const next = parsed?.state;
      if (next) {
        useAuthStore.setState({
          user: next.user ?? null,
          accessToken: next.accessToken ?? null,
          refreshToken: next.refreshToken ?? null,
          loginAt: next.loginAt ?? null,
        });
      }
    } catch {
      // Ignore malformed storage payload
    }
  });
}
