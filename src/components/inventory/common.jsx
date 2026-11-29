import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export const CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'];
export const ITEM_STATUSES = ['IN_USE', 'IN_STORAGE', 'UNDER_REPAIR', 'LOST', 'DISPOSED'];
export const SETTABLE_STATUSES = ['IN_USE', 'IN_STORAGE', 'LOST'];
export const SERVICE_TYPES = ['REPAIR', 'SERVICE', 'INSPECTION'];
export const ATTACHMENT_KINDS = ['IMAGE', 'INVOICE', 'WARRANTY', 'OTHER'];

export const selectClass =
  'flex h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export const textareaClass =
  'flex w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors';

export function NativeSelect({ className, children, ...props }) {
  return <select className={cn(selectClass, className)} {...props}>{children}</select>;
}

export function Field({ label, error, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <Label>{label}</Label>}
      {children}
      {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

export function DetailField({ label, value }) {
  return (
    <div>
      <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
      <p className="text-sm font-medium text-slate-900 dark:text-white break-words mt-0.5">{value || value === 0 ? value : '-'}</p>
    </div>
  );
}

export function SectionTitle({ children, className }) {
  return (
    <p className={cn('text-slate-500 dark:text-slate-400 font-semibold text-[11px] uppercase tracking-wider mb-3', className)}>
      {children}
    </p>
  );
}

export function ErrorText({ error }) {
  const msg = errorMessage(error);
  return msg ? <p className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/50 dark:bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">{msg}</p> : null;
}

export { errorMessage };

export function useInvalidateInventory() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (q) => typeof q.queryKey[0] === 'string' && q.queryKey[0].startsWith('inventory'),
    });
}

export function useBuildings() {
  return useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });
}

export function useRooms(buildingId, enabled = true) {
  return useQuery({
    queryKey: ['rooms-by-building', buildingId || 'all'],
    queryFn: async () =>
      (await api.get('/tenant/rooms', { params: { limit: 200, ...(buildingId && { buildingId }) } })).data.data,
    enabled,
  });
}

export function useResidents(enabled = true) {
  return useQuery({
    queryKey: ['residents-list'],
    queryFn: async () => (await api.get('/tenant/residents', { params: { limit: 200, status: 'ACTIVE' } })).data.data,
    enabled,
  });
}

export function useInventoryCategories() {
  return useQuery({
    queryKey: ['inventory-categories'],
    queryFn: async () => (await api.get('/tenant/inventory/categories')).data.data,
  });
}

export const roomLabel = (r) => (r ? [r.name, r.number && r.number !== r.name ? `(${r.number})` : ''].filter(Boolean).join(' ') : '');
export const personName = (p) => (p ? `${p.firstName || ''} ${p.lastName || ''}`.trim() : '');
export const label = (v) => (v ? String(v).replace(/_/g, ' ') : '-');

/** Drop empty strings/undefined, convert numeric fields. */
export function cleanPayload(form, { numberFields = [], intFields = [] } = {}) {
  const out = {};
  Object.entries(form).forEach(([k, v]) => {
    if (v === '' || v === undefined || v === null) return;
    if (numberFields.includes(k)) out[k] = Number(v);
    else if (intFields.includes(k)) out[k] = parseInt(v, 10);
    else out[k] = typeof v === 'string' ? v.trim() : v;
  });
  return out;
}

export const formatDateTime = (d) =>
  d ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '-';

export const toDateInput = (d) => (d ? String(d).slice(0, 10) : '');

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-200/80 dark:border-slate-800">
      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={!pagination.hasPrev} onClick={() => onPage(pagination.page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <Button variant="outline" size="sm" disabled={!pagination.hasNext} onClick={() => onPage(pagination.page + 1)}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function TabBar({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 p-1 w-fit max-w-full">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
            value === t.value
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          {t.label}
          {t.count > 0 && (
            <span className="ml-1.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function CodeChip({ children }) {
  return (
    <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 ring-1 ring-inset ring-slate-200 dark:ring-slate-700">
      {children}
    </span>
  );
}
