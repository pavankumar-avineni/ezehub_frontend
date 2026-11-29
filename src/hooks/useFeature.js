import { useAuthStore } from '@/stores/authStore';
import { isCoreFeature } from '@/lib/features';
import { has, hasAny } from '@/lib/permissions';

const EMPTY = [];

/** Enabled feature codes for the signed-in tenant user. `undefined` while not yet loaded. */
export function useEnabledFeatures() {
  return useAuthStore((s) => s.user?.enabledFeatures);
}

/** All enabled feature codes (empty array if not loaded). */
export function useFeatures() {
  return useEnabledFeatures() || EMPTY;
}

/** True when the tenant has the feature. Core features are always on. */
export function useFeature(code) {
  const list = useEnabledFeatures();
  if (isCoreFeature(code)) return true;
  return Array.isArray(list) && list.includes(code);
}

export function usePermission(code) {
  return useAuthStore((s) => (s.user?.permissions || []).includes(code));
}

/** True when a tenant user holds exclusively read-only (`:read`) permissions (IAM read-only sub-admin). */
export function useIsReadOnly() {
  return useAuthStore((s) => {
    if (!s.user || s.user.scope === 'PLATFORM') return false;
    const perms = s.user.permissions || [];
    return perms.length > 0 && perms.every((p) => p.endsWith(':read'));
  });
}

/** Permission helpers for platform employees: can(code) / canAny(...codes). */
export function useCan() {
  const permissions = useAuthStore((s) => s.user?.permissions);
  return {
    can: (code) => has(permissions, code),
    canAny: (...codes) => hasAny(permissions, codes),
    permissions: permissions || [],
  };
}