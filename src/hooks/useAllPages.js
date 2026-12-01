import { useQuery } from '@tanstack/react-query';
import { fetchAllPages } from '@/lib/pagination';

/**
 * Every row of a paginated list for dropdowns: requests limit=100 and keeps loading while
 * hasNext is true. Returns the same shape as useQuery (data = array of rows).
 */
export function useAllPages(key, url, params = {}, { enabled = true, staleTime = 60000 } = {}) {
  return useQuery({
    queryKey: [...(Array.isArray(key) ? key : [key]), 'all', params],
    queryFn: () => fetchAllPages(url, params),
    enabled,
    staleTime,
  });
}
