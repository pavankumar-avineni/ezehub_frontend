import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock } from 'lucide-react';
import api from '@/lib/api';
import { formatDate } from '@/lib/utils';

export function useMySubscription(enabled = true) {
  return useQuery({
    queryKey: ['my-subscription'],
    queryFn: async () => (await api.get('/subscription/my')).data.data,
    enabled,
  });
}

/** App-wide banner for trial / expiry state. Tenant users only. */
export function TrialBanner() {
  const { data } = useMySubscription();
  const sub = data?.subscription;
  if (!sub) return null;

  const hasPending = (data.invoices || []).some((i) => i.status === 'PENDING');

  let tone = null;
  let text = null;
  let Icon = Clock;
  if (sub.isTrial && !sub.trialEnded) {
    tone = 'border-zinc-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] text-zinc-800 dark:text-zinc-200';
    text = `Free trial active: ${sub.trialDaysLeft} day${sub.trialDaysLeft === 1 ? '' : 's'} remaining (ends ${formatDate(sub.trialEndsAt)}).`;
  } else if (sub.trialEnded && sub.status !== 'ACTIVE') {
    tone = 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    text = 'Your free trial has ended. Please settle your invoice to continue uninterrupted access.';
    Icon = AlertTriangle;
  } else if (sub.isExpired) {
    tone = 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300';
    text = 'Your subscription period has ended. Please complete payment to reactivate write operations.';
    Icon = AlertTriangle;
  } else if (sub.isExpiringSoon) {
    tone = 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    text = `Your subscription renews in ${sub.daysLeft} day${sub.daysLeft === 1 ? '' : 's'}.`;
    Icon = AlertTriangle;
  }
  if (!text) return null;

  return (
    <div className={`mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${tone}`}>
      <span className="flex items-center gap-2"><Icon className="h-3.5 w-3.5 shrink-0" /> {text}</span>
      <Link to="/subscription" className="inline-flex items-center gap-1 shrink-0 font-semibold hover:underline">
        {hasPending ? 'Pay invoice' : 'Manage subscription'}
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}
