import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef(({ className, type, error, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      'flex h-9 w-full rounded-lg border bg-white dark:bg-[#0D0E12] px-3 py-1.5 text-[13px] text-zinc-900 dark:text-zinc-100 shadow-xs transition-colors file:border-0 file:bg-transparent file:text-xs file:font-medium placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/15 dark:focus-visible:ring-white/20 focus-visible:border-zinc-400 dark:focus-visible:border-white/30 disabled:cursor-not-allowed disabled:opacity-50',
      error
        ? 'border-rose-500 focus-visible:ring-rose-500/25 focus-visible:border-rose-500'
        : 'border-zinc-200 dark:border-white/[0.1]',
      className
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = 'Input';
