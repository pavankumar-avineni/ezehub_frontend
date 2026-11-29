import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

export function FormAlert({ error, message, variant = 'error', className }) {
  const text = message || errorMessage(error);
  if (!text) return null;
  const isSuccess = variant === 'success';
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm',
        isSuccess
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-500/10 dark:text-emerald-300'
          : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/50 dark:bg-rose-500/10 dark:text-rose-300',
        className
      )}
    >
      {isSuccess ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" /> : <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />}
      <span className="flex-1 break-words">{text}</span>
    </div>
  );
}
