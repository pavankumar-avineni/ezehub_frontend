import * as ToastPrimitive from '@radix-ui/react-toast';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { dismissToast, useToasts } from '@/hooks/useToast';
import { cn } from '@/lib/utils';

const VARIANTS = {
  default: {
    box: 'border-zinc-200/80 dark:border-white/[0.1]',
    icon: null,
  },
  success: {
    box: 'border-emerald-500/30 dark:border-emerald-500/30',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />,
  },
  error: {
    box: 'border-rose-500/30 dark:border-rose-500/30',
    icon: <AlertCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />,
  },
  warning: {
    box: 'border-amber-500/30 dark:border-amber-500/30',
    icon: <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />,
  },
  info: {
    box: 'border-blue-500/30 dark:border-blue-500/30',
    icon: <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />,
  },
};

export function Toaster() {
  const { toasts } = useToasts();

  return (
    <ToastPrimitive.Provider swipeDirection="right">
      {toasts.map((t) => {
        const style = VARIANTS[t.variant] || VARIANTS.default;
        return (
          <ToastPrimitive.Root
            key={t.id}
            duration={t.duration}
            open={t.open}
            onOpenChange={(open) => !open && dismissToast(t.id)}
            className={cn(
              'group pointer-events-auto relative flex w-full items-start gap-2.5 overflow-hidden rounded-xl glass-chrome p-3.5 pr-9 shadow-elevated text-zinc-900 dark:text-zinc-100 transition-all data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-80 data-[state=open]:slide-in-from-bottom-4 sm:data-[state=open]:slide-in-from-right-full',
              style.box
            )}
          >
            {style.icon}
            <div className="min-w-0 flex-1 space-y-0.5">
              {t.title && <ToastPrimitive.Title className="text-[13px] font-medium leading-snug">{t.title}</ToastPrimitive.Title>}
              {t.description && <ToastPrimitive.Description className="text-xs text-zinc-500 dark:text-zinc-400">{t.description}</ToastPrimitive.Description>}
            </div>
            <ToastPrimitive.Close
              aria-label="Dismiss notification"
              className="absolute right-2.5 top-2.5 rounded-md p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-white/[0.08]"
            >
              <X className="h-3.5 w-3.5" />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        );
      })}
      <ToastPrimitive.Viewport className="fixed bottom-4 right-4 z-[100] flex max-h-screen w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 outline-none" />
    </ToastPrimitive.Provider>
  );
}
