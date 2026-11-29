import { cn, getStatusColor } from '@/lib/utils';

export function Badge({ className, variant = 'default', ...props }) {
  const variants = {
    default: 'bg-amber-500/12 text-amber-800 ring-1 ring-inset ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30',
    secondary: 'bg-zinc-100 text-zinc-800 ring-1 ring-inset ring-zinc-300/60 dark:bg-white/[0.07] dark:text-zinc-200 dark:ring-white/[0.12]',
    success: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25',
    warning: 'bg-amber-500/15 text-amber-800 ring-1 ring-inset ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30',
    destructive: 'bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25',
    outline: 'border border-zinc-200 dark:border-amber-500/20 text-zinc-700 dark:text-zinc-300 bg-transparent',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        variants[variant] || variants.default,
        className
      )}
      {...props}
    />
  );
}

export function StatusBadge({ status, className }) {
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap', getStatusColor(status), className)}>
      {status?.replace(/_/g, ' ') || '-'}
    </span>
  );
}
