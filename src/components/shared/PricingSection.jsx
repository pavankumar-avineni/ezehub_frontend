import { useQuery } from '@tanstack/react-query';
import { Check, ArrowRight } from 'lucide-react';
import api from '@/lib/api';
import { formatFeaturePrice, formatINR } from '@/lib/features';
import { groupFeatures } from '@/components/billing/shared';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function usePublicPricing() {
  return useQuery({
    queryKey: ['public-pricing'],
    queryFn: async () => (await api.get('/subscription/pricing')).data.data,
    staleTime: 5 * 60 * 1000,
  });
}

/** Public pricing: per-bed rate, trial, examples and feature table. All values come from the API. */
export default function PricingSection({ onGetStarted }) {
  const { data, isLoading, error } = usePublicPricing();

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="text-center space-y-3 max-w-md mx-auto">
          <Skeleton className="h-4 w-24 mx-auto" />
          <Skeleton className="h-10 w-64 mx-auto" />
          <Skeleton className="h-4 w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto glass-card p-8 text-center">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Pricing information is temporarily unavailable.</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="text-center mb-10">
        <span className="inline-flex items-center rounded-md border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
          Transparent Pricing
        </span>
        <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-950 dark:text-white mt-3 tabular-nums">
          {formatINR(data.ratePerBed)}{' '}
          <span className="text-lg sm:text-xl font-normal text-zinc-500 dark:text-zinc-400">/ bed / month</span>
        </h2>
        {data.trialDays > 0 && (
          <p className="mt-3 inline-flex items-center rounded-md bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-500/20">
            Includes {data.trialDays}-day free trial
          </p>
        )}
        <p className="mt-3 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto">
          Pay only for configured beds in your workspace plus any optional add-on modules you enable.
          {Number(data.taxPercent) > 0 ? ` Prices exclude ${Number(data.taxPercent)}% tax.` : ''}
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-3 mb-8">
        {(data.examples || []).map((ex) => (
          <div
            key={ex.beds}
            className="glass-card p-5 text-center"
          >
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {ex.beds} Beds
            </p>
            <p className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mt-1.5 tabular-nums">
              {formatINR(ex.monthlyAmount)}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">estimated / month</p>
          </div>
        ))}
      </div>

      <div className="glass-card overflow-hidden">
        {groupFeatures(data.features).map(([group, list]) => (
          <div key={group}>
            <div className="px-5 py-2 bg-zinc-50/90 dark:bg-white/[0.03] border-b border-zinc-200/80 dark:border-white/[0.07] font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {group}
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
              {list.map((f) => (
                <div key={f.code} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">{f.name}</p>
                    {f.description && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{f.description}</p>
                    )}
                  </div>
                  {f.isCore ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 shrink-0">
                      <Check className="h-3 w-3" /> Included
                    </span>
                  ) : (
                    <span className="text-[13px] font-medium text-zinc-800 dark:text-zinc-200 tabular-nums shrink-0">
                      {formatFeaturePrice(f.price, f.priceType)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {onGetStarted && (
        <div className="text-center mt-8">
          <Button size="lg" onClick={onGetStarted} className="px-7">
            Start your {data.trialDays > 0 ? `${data.trialDays}-day free trial` : 'account'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
