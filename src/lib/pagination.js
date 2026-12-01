import api from '@/lib/api';

export const PAGE_SIZES = [10, 20, 50, 100];
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;
export const MAX_PAGE = 999999;

/** Whole number inside [min, max], otherwise the fallback. Never lets an invalid page/limit reach the API. */
export function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
export const safePage = (v) => clampInt(v, 1, MAX_PAGE, 1);
export const safeLimit = (v, fallback = DEFAULT_LIMIT) => clampInt(v, 1, MAX_LIMIT, fallback);

/** Rows + pagination (+ unreadCount) out of a list response body: { data: [...], meta: { pagination, unreadCount } }. */
export function readList(body) {
  const rows = Array.isArray(body?.data) ? body.data : [];
  const pagination = body?.meta?.pagination || null;
  return { rows, pagination, unreadCount: body?.meta?.unreadCount ?? null };
}

/**
 * Every row of a paginated list, for dropdowns. Requests limit=100 and keeps loading
 * while meta.pagination.hasNext is true.
 */
export async function fetchAllPages(url, params = {}, { maxPages = 100 } = {}) {
  const all = [];
  let page = 1;
  for (;;) {
    const res = await api.get(url, { params: { ...params, page, limit: MAX_LIMIT } });
    const { rows, pagination } = readList(res.data);
    all.push(...rows);
    if (!pagination?.hasNext || page >= maxPages) break;
    page += 1;
  }
  return all;
}
