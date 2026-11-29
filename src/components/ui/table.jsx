import { cn } from '@/lib/utils';

export function Table({ className, wrapperClassName, ...props }) {
  return (
    <div className={cn('relative w-full overflow-x-auto', wrapperClassName)}>
      <table className={cn('w-full caption-bottom text-[13px]', className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }) {
  return (
    <thead
      className={cn(
        'bg-zinc-50/90 dark:bg-white/[0.025] [&_tr]:border-b [&_tr]:border-zinc-200/80 dark:[&_tr]:border-white/[0.08]',
        className
      )}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }) {
  return <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />;
}

export function TableRow({ className, ...props }) {
  return (
    <tr
      className={cn(
        'border-b border-zinc-100 dark:border-white/[0.06] transition-colors hover:bg-zinc-50/80 dark:hover:bg-white/[0.03]',
        className
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }) {
  return (
    <th
      className={cn(
        'h-9 px-4 text-left align-middle font-medium text-zinc-500 dark:text-zinc-400 text-[11px] uppercase tracking-wider whitespace-nowrap',
        className
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }) {
  return <td className={cn('px-4 py-3 align-middle text-zinc-700 dark:text-zinc-200', className)} {...props} />;
}
