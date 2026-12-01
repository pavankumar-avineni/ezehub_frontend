import { useEffect } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { readList } from '@/lib/pagination';

/**
 * One page of a paginated list, driven by usePagination.
 *
 * - Keeps the previous rows on screen while the next page loads (`isFetching` for a spinner).
 * - If the current page is beyond the last page (e.g. the last row of the last page was deleted)
 *   it jumps to the last available page.
 * - `params` are extra query params (translate UI filters into API filters here).
 * - After create/update/delete call queryClient.invalidateQueries({ queryKey: [key] }) to refetch.
 */
export function usePagedQuery(pg, { key, url, params, mapParams, enabled = true, refetchInterval }) {
  const extra = params || {};
  // mapParams(apiParams) can rename/drop UI-only values (e.g. drop status=ALL) before they are sent.
  const sent = mapParams ? mapParams(pg.apiParams) : pg.apiParams;
  const query = useQuery({
    queryKey: [...(Array.isArray(key) ? key : [key]), sent, extra],
    queryFn: async () => readList((await api.get(url, { params: { ...sent, ...extra } })).data),
    placeholderData: keepPreviousData,
    enabled,
    refetchInterval,
  });

  const pagination = query.data?.pagination ?? null;
  const rows = query.data?.rows ?? [];

  useEffect(() => {
    if (!pagination || query.isPlaceholderData) return;
    const last = Math.max(1, Number(pagination.totalPages) || 1);
    if (pg.page > last) pg.setPage(last, { replace: true });
  }, [pagination, query.isPlaceholderData, pg]);

  return {
    rows,
    pagination,
    unreadCount: query.data?.unreadCount ?? null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isPreviousData: query.isPlaceholderData,
    isEmpty: !query.isLoading && rows.length === 0,
    error: query.error,
    refetch: query.refetch,
    query,
  };
}

/** Every row of a paginated list (for dropdowns). See fetchAllPages. */
export { useAllPages } from '@/hooks/useAllPages';
