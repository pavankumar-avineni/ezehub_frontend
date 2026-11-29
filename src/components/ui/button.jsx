import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default: 'bg-gradient-to-r from-[#C89B3C] via-[#DFBA5C] to-[#B8860B] text-zinc-950 font-semibold shadow-gold hover:brightness-105',
        destructive: 'bg-rose-600 text-white shadow-xs hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500',
        success: 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700',
        outline: 'border border-zinc-200 dark:border-amber-500/20 bg-white dark:bg-white/[0.03] hover:bg-amber-500/5 dark:hover:bg-amber-500/10 text-zinc-800 dark:text-zinc-100 hover:border-amber-500/45 shadow-xs',
        secondary: 'bg-zinc-900 text-amber-200 hover:bg-zinc-800 dark:bg-white/[0.08] dark:text-amber-200 dark:hover:bg-white/[0.14]',
        ghost: 'hover:bg-amber-500/10 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-amber-200',
        link: 'text-amber-700 dark:text-amber-400 underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-3.5 py-2',
        xs: 'h-7 rounded-md px-2.5 text-xs',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-lg px-5 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />;
});
Button.displayName = 'Button';

export { buttonVariants };
