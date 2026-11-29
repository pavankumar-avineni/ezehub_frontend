import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, X, UtensilsCrossed, Coffee, Sun, Cookie, Moon, Copy, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/errors';
import { useIsReadOnly } from '@/hooks/useFeature';
import { toast } from '@/hooks/useToast';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = [
  { key: 'BREAKFAST', label: 'Breakfast', icon: Coffee, tone: 'text-zinc-700 dark:text-zinc-200', chip: 'border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02]' },
  { key: 'LUNCH', label: 'Lunch', icon: Sun, tone: 'text-zinc-700 dark:text-zinc-200', chip: 'border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02]' },
  { key: 'SNACKS', label: 'Snack', icon: Cookie, tone: 'text-zinc-700 dark:text-zinc-200', chip: 'border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02]' },
  { key: 'DINNER', label: 'Dinner', icon: Moon, tone: 'text-zinc-700 dark:text-zinc-200', chip: 'border-zinc-200/90 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02]' },
];

export default function FoodMenuPage() {
  const isReadOnly = useIsReadOnly();
  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [activeDay, setActiveDay] = useState('ALL');
  const [drafts, setDrafts] = useState({});
  const queryClient = useQueryClient();

  const { data: buildings, isLoading: bLoading } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  useEffect(() => {
    if (!selectedBuilding && buildings?.length > 0) {
      setSelectedBuilding(buildings[0].id);
    }
  }, [buildings, selectedBuilding]);

  const { data: menu, isLoading, error } = useQuery({
    queryKey: ['food-menu', selectedBuilding],
    queryFn: async () => (await api.get(`/tenant/menu/${selectedBuilding}`)).data.data,
    enabled: !!selectedBuilding,
  });

  const saveMutation = useMutation({
    mutationFn: (body) => api.post('/tenant/menu', body),
    onSuccess: (res, vars) => {
      const updated = res.data?.data;
      const dayName = DAYS[vars.dayOfWeek];
      // Reflect immediately in React Query cache before refetch finishes
      queryClient.setQueryData(['food-menu', selectedBuilding], (prev) => {
        const next = { ...(prev || {}) };
        const dayEntries = [...(next[dayName] || [])];
        const idx = dayEntries.findIndex((m) => m.mealType === vars.mealType);
        const record = updated || { mealType: vars.mealType, items: vars.items };
        if (idx >= 0) dayEntries[idx] = record;
        else dayEntries.push(record);
        next[dayName] = dayEntries;
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ['food-menu', selectedBuilding] });
      toast.success(`${dayName} ${vars.mealType.toLowerCase()} updated`);
    },
    onError: (e) => toast.error('Failed to update menu', errorMessage(e)),
  });

  const bulkCopyMutation = useMutation({
    mutationFn: (menus) => api.put(`/tenant/menu/${selectedBuilding}/bulk`, { menus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['food-menu', selectedBuilding] });
      toast.success('Day menu copied across all 7 days');
    },
    onError: (e) => toast.error('Copy failed', errorMessage(e)),
  });

  const cellKey = (dayIdx, mealKey) => `${dayIdx}-${mealKey}`;

  const handleAddItem = (dayIdx, mealKey, currentItems) => {
    const k = cellKey(dayIdx, mealKey);
    const raw = (drafts[k] || '').trim();
    if (!raw) return;
    // Allow comma-separated entry (e.g. "Idli, Vada, Sambar") or single dish
    const additions = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!additions.length) return;

    setDrafts((prev) => ({ ...prev, [k]: '' }));
    saveMutation.mutate({
      buildingId: selectedBuilding,
      dayOfWeek: dayIdx,
      mealType: mealKey,
      items: [...(currentItems || []), ...additions],
    });
  };

  const handleRemoveItem = (dayIdx, mealKey, currentItems, idx) => {
    const newItems = currentItems.filter((_, i) => i !== idx);
    saveMutation.mutate({
      buildingId: selectedBuilding,
      dayOfWeek: dayIdx,
      mealType: mealKey,
      items: newItems,
    });
  };

  const handleCopyDayToAll = (sourceDayName) => {
    const sourceMenus = menu?.[sourceDayName] || [];
    if (!sourceMenus.length) {
      return toast.warning('Nothing to copy', `Add dishes on ${sourceDayName} first.`);
    }
    const payload = [];
    DAYS.forEach((dayName, dayIdx) => {
      if (dayName === sourceDayName) return;
      MEALS.forEach(({ key }) => {
        const src = sourceMenus.find((m) => m.mealType === key);
        if (src) {
          payload.push({ dayOfWeek: dayIdx, mealType: key, items: src.items || [] });
        }
      });
    });
    if (payload.length) bulkCopyMutation.mutate(payload);
  };

  const visibleDays = activeDay === 'ALL' ? DAYS.map((d, i) => [d, i]) : [[DAYS[Number(activeDay)], Number(activeDay)]];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Weekly Food Menu"
        description="Configure all 7 days across Breakfast, Lunch, Snack, and Dinner — updates sync live for residents"
        actions={
          isReadOnly ? <Badge variant="secondary">Read-Only View</Badge> : undefined
        }
      />

      <DataToolbar
        filters={
          <div className="flex flex-wrap items-center gap-3 w-full">
            {(buildings || []).length > 1 ? (
              <NativeSelect
                value={selectedBuilding}
                onChange={(e) => setSelectedBuilding(e.target.value)}
                className="w-52"
                aria-label="Select property"
              >
                <option value="">Choose PG...</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            ) : buildings?.[0] ? (
              <div className="inline-flex h-9 items-center rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0D0E12] px-3 text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                {buildings[0].name}
              </div>
            ) : null}

            {selectedBuilding && (
              <Tabs value={activeDay} onValueChange={setActiveDay}>
                <TabsList>
                  <TabsTrigger value="ALL">All 7 Days</TabsTrigger>
                  {DAYS.map((day, idx) => (
                    <TabsTrigger key={day} value={String(idx)}>{day.slice(0, 3)}</TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            )}
          </div>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {bLoading || isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : !selectedBuilding ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No PG configured yet"
          description="Set up your PG property in Rooms & Beds to manage the 7-day meal schedule."
        />
      ) : (
        <div className="space-y-4">
          {visibleDays.map(([day, dayIdx]) => {
            const dayMenu = menu?.[day] || [];
            const dayCount = dayMenu.reduce((sum, m) => sum + (m.items?.length || 0), 0);
            return (
              <Card key={day} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{day}</h3>
                    <Badge variant="outline">{dayCount} item{dayCount === 1 ? '' : 's'}</Badge>
                  </div>
                  {!isReadOnly && dayCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={bulkCopyMutation.isPending}
                      onClick={() => handleCopyDayToAll(day)}
                    >
                      {bulkCopyMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy {day.slice(0, 3)} to all days
                    </Button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {MEALS.map(({ key: mealKey, label, icon: MealIcon, tone, chip }) => {
                    const mealData = dayMenu.find((m) => m.mealType === mealKey);
                    const items = mealData?.items || [];
                    const k = cellKey(dayIdx, mealKey);
                    const draft = drafts[k] || '';

                    return (
                      <div
                        key={mealKey}
                        className={`rounded-xl border p-3.5 flex flex-col justify-between transition-colors ${chip}`}
                      >
                        <div>
                          <div className={`flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider mb-2.5 ${tone}`}>
                            <MealIcon className="h-3.5 w-3.5 text-zinc-400" />
                            <span>{label}</span>
                          </div>
                          <div className="space-y-1.5 mb-3">
                            {items.map((item, idx) => (
                              <div
                                key={`${item}-${idx}`}
                                className="flex items-center justify-between gap-2 rounded-md bg-white dark:bg-[#0D0E12] border border-zinc-200/80 dark:border-white/[0.08] px-2.5 py-1.5 text-xs text-zinc-800 dark:text-zinc-100"
                              >
                                <span className="truncate font-medium">{item}</span>
                                {!isReadOnly && (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${item} from ${day} ${label}`}
                                    disabled={saveMutation.isPending}
                                    onClick={() => handleRemoveItem(dayIdx, mealKey, items, idx)}
                                    className="text-slate-400 hover:text-rose-500 transition-colors shrink-0"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                            {items.length === 0 && (
                              <p className="text-xs text-slate-400 italic py-1.5">No dishes set</p>
                            )}
                          </div>
                        </div>

                        {!isReadOnly && (
                          <div className="flex gap-1.5 pt-1">
                            <Input
                              className="h-8 text-xs"
                              placeholder={`Add ${label.toLowerCase()}...`}
                              value={draft}
                              onChange={(e) => setDrafts((prev) => ({ ...prev, [k]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddItem(dayIdx, mealKey, items);
                                }
                              }}
                            />
                            <Button
                              type="button"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              disabled={!draft.trim() || saveMutation.isPending}
                              aria-label={`Add item to ${day} ${label}`}
                              onClick={() => handleAddItem(dayIdx, mealKey, items)}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
