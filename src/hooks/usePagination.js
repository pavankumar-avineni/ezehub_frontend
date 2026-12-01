import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEFAULT_LIMIT, safeLimit, safePage } from '@/lib/pagination';

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Page, page size and filters for one list.
 *
 * - Everything lives in the URL query string (?page=2&limit=50&status=ACTIVE) so refresh and
 *   back/forward work. Pass `urlSync: false` (or a `prefix`) for lists embedded in tabs/dialogs.
 * - Changing any filter, search text or sort goes back to page 1.
 * - Keys listed in `debounce` (default: search) update `values` immediately for typing, and are
 *   committed to the URL / API params after ~300 ms.
 *
 * `filters` are the committed values (what the API sees). `values` include text still being typed.
 */
export function usePagination({ filters: defaults = {}, limit: defaultLimit = DEFAULT_LIMIT, debounce = ['search'], prefix = '', urlSync = true } = {}) {
  const [sp, setSp] = useSearchParams();
  const defaultsRef = useRef(defaults);
  const keys = useMemo(() => Object.keys(defaultsRef.current), []);
  const [local, setLocal] = useState({ page: 1, limit: safeLimit(defaultLimit), filters: { ...defaults } });
  const [draft, setDraft] = useState({});
  const timers = useRef({});

  // Committed state: from the URL when synced, otherwise local.
  const committed = useMemo(() => {
    if (!urlSync) return local;
    const filters = {};
    keys.forEach((k) => {
      const name = `${prefix}${k}`;
      filters[k] = sp.has(name) ? sp.get(name) : defaultsRef.current[k];
    });
    return {
      page: safePage(sp.get(`${prefix}page`)),
      limit: safeLimit(sp.get(`${prefix}limit`), safeLimit(defaultLimit)),
      filters,
    };
  }, [urlSync, local, sp, keys, prefix, defaultLimit]);

  const commit = useCallback((next, { replace = false } = {}) => {
    if (!urlSync) { setLocal(next); return; }
    setSp((prev) => {
      const p = new URLSearchParams(prev);
      keys.forEach((k) => {
        const name = `${prefix}${k}`;
        const v = next.filters[k] ?? '';
        if (v === (defaultsRef.current[k] ?? '')) p.delete(name); else p.set(name, v);
      });
      if (next.page > 1) p.set(`${prefix}page`, String(next.page)); else p.delete(`${prefix}page`);
      if (next.limit !== safeLimit(defaultLimit)) p.set(`${prefix}limit`, String(next.limit)); else p.delete(`${prefix}limit`);
      return p;
    }, { replace });
  }, [urlSync, setSp, keys, prefix, defaultLimit]);

  const latest = useRef(committed);
  latest.current = committed;

  const setPage = useCallback((n, opts) => commit({ ...latest.current, page: safePage(n) }, opts), [commit]);
  const setLimit = useCallback((n) => commit({ ...latest.current, limit: safeLimit(n, safeLimit(defaultLimit)), page: 1 }), [commit, defaultLimit]);

  const setFilter = useCallback((key, value) => {
    const v = value ?? '';
    if (debounce.includes(key)) {
      setDraft((d) => ({ ...d, [key]: v }));
      clearTimeout(timers.current[key]);
      timers.current[key] = setTimeout(() => {
        commit({ ...latest.current, page: 1, filters: { ...latest.current.filters, [key]: String(v).trim() } }, { replace: true });
        setDraft((d) => { const { [key]: _gone, ...rest } = d; return rest; });
      }, SEARCH_DEBOUNCE_MS);
      return;
    }
    clearTimeout(timers.current[key]);
    setDraft((d) => { const { [key]: _gone, ...rest } = d; return rest; });
    commit({ ...latest.current, page: 1, filters: { ...latest.current.filters, [key]: v } });
  }, [commit, debounce]);

  /** Change several filters at once (single history entry, one reset to page 1). */
  const setFilters = useCallback((patch) => {
    Object.keys(patch).forEach((k) => clearTimeout(timers.current[k]));
    setDraft((d) => { const n = { ...d }; Object.keys(patch).forEach((k) => delete n[k]); return n; });
    commit({ ...latest.current, page: 1, filters: { ...latest.current.filters, ...patch } });
  }, [commit]);

  const reset = useCallback(() => {
    Object.values(timers.current).forEach(clearTimeout);
    setDraft({});
    commit({ page: 1, limit: safeLimit(defaultLimit), filters: { ...defaultsRef.current } });
  }, [commit, defaultLimit]);

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const values = { ...committed.filters, ...draft };
  // Query params for the API: page, limit and every non-empty filter.
  const apiParams = useMemo(() => {
    const out = { page: committed.page, limit: committed.limit };
    Object.entries(committed.filters).forEach(([k, v]) => { if (v !== '' && v !== null && v !== undefined) out[k] = v; });
    return out;
  }, [committed]);

  return {
    page: committed.page,
    limit: committed.limit,
    filters: committed.filters,
    values,
    apiParams,
    setPage,
    setLimit,
    setFilter,
    setFilters,
    reset,
  };
}
