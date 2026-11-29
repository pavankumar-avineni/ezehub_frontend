import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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
    { name: 'ezehub-tenant-auth' }
  )
);

// Sync rotated tokens across browser tabs so one tab's refresh never invalidates another tab
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== 'ezehub-tenant-auth' || !e.newValue) return;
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
