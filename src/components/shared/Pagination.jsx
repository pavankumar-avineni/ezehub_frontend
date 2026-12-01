import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PAGE_SIZES } from '@/lib/pagination';

/**
 * Pagination control driven by meta.pagination.
 *
 * <Pagination pg={pg} pagination={pagination} loading={isFetching} />
 * or <Pagination pagination={pagination} onPage={setPage} onLimit={setLimit} />
 *
 * Shows "Showing a-b of total", previous/next (disabled via hasPrev/hasNext), "Page X of Y"
 * and a page-size selector. Renders nothing while there is no data yet or when total is 0
 * (the list itself shows its empty state).
 */
export function Pagination({ pagination, pg, onPage, onLimit, loading = false, className, sizes = PAGE_SIZES }) {
  if (!pagination) return null;
  const go = onPage || pg?.setPage;
  const setSize = onLimit || pg?.setLimit;

  const page = Number(pagination.page) || 1;
  const limit = Number(pagination.limit) || 20;
  const total = Number(pagination.total) || 0;
  if (total === 0) return null;
  const totalPages = Math.max(1, Number(pagination.totalPages) || Math.ceil(total / limit));
  const hasPrev = pagination.hasPrev ?? page > 1;
  const hasNext = pagination.hasNext ?? page < totalPages;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const sizeOptions = sizes.includes(limit) ? sizes : [...sizes, limit].sort((a, b) => a - b);

  return (
    <div className={cn('flex flex-col gap-2 border-t border-slate-200/80 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between', className)}>
      <p className="flex items-center gap-2 text-xs tabular-nums text-slate-500 dark:text-slate-400">
        Showing <span className="font-medium text-slate-700 dark:text-slate-200">{start}–{end}</span> of{' '}
        <span className="font-medium text-slate-700 dark:text-slate-200">{total}</span>
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-500" aria-label="Loading" />}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {setSize && (
          <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            Rows
            <select
              value={limit}
              onChange={(e) => setSize(Number(e.target.value))}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              aria-label="Rows per page"
            >
              {sizeOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        )}
        <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">Page {page} of {totalPages}</span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={!hasPrev || !go} onClick={() => go(page - 1)}>
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={!hasNext || !go} onClick={() => go(page + 1)}>
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Pagination;
