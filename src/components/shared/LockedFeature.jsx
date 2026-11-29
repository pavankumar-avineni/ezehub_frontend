import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Lock } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureStore } from '@/stores/featureStore';
import { formatFeaturePrice, formatINR, monthlyCostFor } from '@/lib/features';

/** Tenant feature list. Shared cache key with the Subscription page. */
export function useMyFeatures(enabled = true) {
  return useQuery({
    queryKey: ['my-features'],
    queryFn: async () => (await api.get('/subscription/my/features')).data.data,
    enabled,
  });
}

export function LockedFeatureContent({ code, onBack }) {
  const { data, isLoading } = useMyFeatures();
  const feature = (data?.features || []).find((f) => f.code === code);
  const beds = data?.billableBeds ?? 0;
  const price = feature ? feature.effectivePrice ?? feature.price : null;
  const cost = feature ? feature.monthlyCost ?? monthlyCostFor(price, feature.priceType, beds) : null;

  return (
    <div className="mx-auto max-w-md text-center py-8 space-y-5">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1]">
        <Lock className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
      </div>
      <div className="space-y-1.5">
        <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 ring-1 ring-inset ring-amber-500/25">
          Add-on Not Enabled
        </span>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 pt-1">
          {feature?.name || (code ? code.replace(/_/g, ' ') : 'Feature Locked')}
        </h2>
        {feature?.description && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{feature.description}</p>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-20 w-full rounded-lg" />
      ) : feature ? (
        <div className="rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.03] p-4 text-left space-y-2.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Rate</span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">{formatFeaturePrice(price, feature.priceType)}</span>
          </div>
          <div className="flex justify-between text-xs border-t border-zinc-200/70 dark:border-white/[0.06] pt-2">
            <span className="text-zinc-500 dark:text-zinc-400">Est. monthly cost{feature.priceType === 'PER_BED' ? ` (${beds} beds)` : ''}</span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">{formatINR(cost)}</span>
          </div>
        </div>
      ) : null}

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Contact your EzeHub account manager to enable this add-on for your organization.
      </p>
      {onBack && (
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" /> Go back
        </Button>
      )}
    </div>
  );
}

/** Full page version used by route guards. */
export function LockedFeaturePage({ code }) {
  const navigate = useNavigate();
  return (
    <div className="glass-card p-6">
      <LockedFeatureContent code={code} onBack={() => navigate(-1)} />
    </div>
  );
}

/** Global modal shown when any API call returns FEATURE_NOT_ENABLED. Mount once. */
export function LockedFeatureModal() {
  const code = useFeatureStore((s) => s.lockedFeature);
  const clear = useFeatureStore((s) => s.clearLocked);
  const navigate = useNavigate();
  return (
    <Dialog open={!!code} onOpenChange={(o) => !o && clear()}>
      <DialogContent>
        <DialogHeader className="sr-only">
          <DialogTitle>Feature Locked</DialogTitle>
        </DialogHeader>
        {code && <LockedFeatureContent code={code} onBack={() => { clear(); navigate('/'); }} />}
      </DialogContent>
    </Dialog>
  );
}
