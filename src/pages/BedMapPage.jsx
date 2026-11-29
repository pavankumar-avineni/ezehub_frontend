import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, User, Map as MapIcon, ArrowRightLeft, LogOut, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePermission } from '@/hooks/useFeature';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

export default function BedMapPage() {
  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedBed, setSelectedBed] = useState(null);
  const [assignResident, setAssignResident] = useState('');
  const [targetBedId, setTargetBedId] = useState('');
  const [confirmCheckout, setConfirmCheckout] = useState(false);
  const queryClient = useQueryClient();

  const canTransfer = usePermission('residents:transfer');
  const canCheckout = usePermission('residents:checkout');

  const { data: buildings, isLoading: bLoading } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  useEffect(() => {
    if (!selectedBuilding && buildings?.length > 0) {
      setSelectedBuilding(buildings[0].id);
    }
  }, [buildings, selectedBuilding]);

  const { data: bedMap, isLoading } = useQuery({
    queryKey: ['bed-map', selectedBuilding],
    queryFn: async () => (await api.get(`/tenant/bed-map/${selectedBuilding}`)).data.data,
    enabled: !!selectedBuilding,
  });

  const { data: residents } = useQuery({
    queryKey: ['residents-for-assign'],
    queryFn: async () => (await api.get('/tenant/residents', { params: { status: 'ACTIVE', limit: 200 } })).data.data,
    enabled: !!selectedBed && !selectedBed.resident,
  });

  const { data: availableBeds } = useQuery({
    queryKey: ['available-beds'],
    queryFn: async () => (await api.get('/tenant/beds', { params: { status: 'AVAILABLE', limit: 200 } })).data.data,
    enabled: !!selectedBed && !!selectedBed.resident && canTransfer,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['bed-map'] });
    queryClient.invalidateQueries({ queryKey: ['residents'] });
    queryClient.invalidateQueries({ queryKey: ['residents-for-assign'] });
    queryClient.invalidateQueries({ queryKey: ['available-beds'] });
  };

  const transferMutation = useMutation({
    mutationFn: ({ residentId, toBedId }) => api.post(`/tenant/residents/${residentId}/transfer`, { toBedId }),
    onSuccess: () => {
      refreshAll();
      setSelectedBed(null);
      setAssignResident('');
      setTargetBedId('');
      toast.success('Bed updated successfully');
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: (residentId) => api.post(`/tenant/residents/${residentId}/checkout`, { checkOutDate: new Date().toISOString() }),
    onSuccess: () => {
      refreshAll();
      setConfirmCheckout(false);
      setSelectedBed(null);
      toast.success('Resident checked out and bed freed');
    },
    onError: (e) => {
      setConfirmCheckout(false);
      toast.error('Checkout failed', errorMessage(e));
    },
  });

  const summary = useMemo(() => {
    const counts = { total: 0, available: 0, occupied: 0, maintenance: 0 };
    (bedMap || []).forEach((fl) =>
      fl.rooms.forEach((rm) =>
        rm.beds.forEach((b) => {
          counts.total += 1;
          if (b.status === 'OCCUPIED') counts.occupied += 1;
          else if (b.status === 'MAINTENANCE') counts.maintenance += 1;
          else counts.available += 1;
        })
      )
    );
    const rate = counts.total ? Math.round((counts.occupied / counts.total) * 100) : 0;
    return { ...counts, rate };
  }, [bedMap]);

  const filteredFloors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(bedMap || [])]
      .sort((a, b) => Number(a.number ?? 0) - Number(b.number ?? 0))
      .map((fl) => ({
        ...fl,
        rooms: [...fl.rooms]
          .sort((a, b) => String(a.number || a.name || '').localeCompare(String(b.number || b.name || ''), undefined, { numeric: true }))
          .map((rm) => {
            const beds = [...rm.beds]
              .sort((a, b) => String(a.label || '').localeCompare(String(b.label || ''), undefined, { numeric: true }))
              .filter((b) => {
                if (statusFilter && b.status !== statusFilter) return false;
                if (!q) return true;
                return (
                  b.label.toLowerCase().includes(q) ||
                  rm.name.toLowerCase().includes(q) ||
                  String(rm.number).toLowerCase().includes(q) ||
                  b.resident?.name?.toLowerCase().includes(q)
                );
              });
            return { ...rm, beds };
          })
          .filter((rm) => rm.beds.length > 0 || (!q && !statusFilter)),
      }))
      .filter((fl) => fl.rooms.length > 0);
  }, [bedMap, search, statusFilter]);

  const getBedClasses = (bed) => {
    if (bed.status === 'AVAILABLE') {
      return 'border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0D0E12] hover:border-zinc-400 text-zinc-700 dark:text-zinc-200';
    }
    if (bed.status === 'MAINTENANCE') {
      return 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    }
    if (bed.gender === 'MALE') {
      return 'border-blue-500/35 bg-blue-500/10 hover:border-blue-500/60 text-blue-700 dark:text-blue-200';
    }
    if (bed.gender === 'FEMALE') {
      return 'border-rose-500/35 bg-rose-500/10 hover:border-rose-500/60 text-rose-700 dark:text-rose-200';
    }
    return 'border-zinc-300 dark:border-white/20 bg-zinc-100 dark:bg-white/[0.06] text-zinc-800 dark:text-zinc-200';
  };

  return (
    <div>
      <PageHeader title="Bed Map" description="Live visual occupancy grid — select any bed to inspect, assign, or transfer" />

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search room, bed, or resident..."
        filters={
          <>
            {buildings?.length === 1 ? (
              <div className="inline-flex h-9 items-center rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0D0E12] px-3 text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                {buildings[0].name}
              </div>
            ) : (
              <NativeSelect
                value={selectedBuilding}
                onChange={(e) => setSelectedBuilding(e.target.value)}
                className="w-48"
                aria-label="Building"
              >
                <option value="">Choose PG...</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            )}
            <NativeSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-40"
              aria-label="Bed status"
            >
              <option value="">All Statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="OCCUPIED">Occupied</option>
              <option value="MAINTENANCE">Maintenance</option>
            </NativeSelect>
          </>
        }
      />

      {/* Stats + Legend Strip */}
      {selectedBuilding && bedMap && (
        <div className="glass-card mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-medium tabular-nums">
            <span className="text-slate-600 dark:text-slate-300">Total: <strong>{summary.total}</strong></span>
            <span className="text-emerald-600 dark:text-emerald-400">Available: <strong>{summary.available}</strong></span>
            <span className="text-primary">Occupied: <strong>{summary.occupied}</strong> ({summary.rate}%)</span>
            {summary.maintenance > 0 && (
              <span className="text-amber-600 dark:text-amber-400">Maintenance: <strong>{summary.maintenance}</strong></span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700" /> Available</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-100 border border-blue-400" /> Male</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-100 border border-rose-400" /> Female</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-400" /> Maintenance</span>
          </div>
        </div>
      )}

      {bLoading || isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
        </div>
      ) : !selectedBuilding ? (
        <EmptyState
          icon={MapIcon}
          title="No property selected"
          description="Select or create a building in Properties to visualize its floor and bed layout."
        />
      ) : filteredFloors.length === 0 ? (
        <EmptyState
          icon={MapIcon}
          title="No matching beds found"
          description="Try clearing your search or status filter."
        />
      ) : (
        <div className="space-y-4">
          {filteredFloors.map((floor) => (
            <Card key={floor.id} className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {floor.name} <span className="text-xs font-normal text-slate-500">· Floor {floor.number}</span>
                </h3>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {floor.rooms.map((room) => (
                  <div key={room.id} className="ezehub-floating-wave-box rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3.5">
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {room.name} <span className="text-slate-400 font-normal">({room.number})</span>
                      </p>
                      <span className="text-[11px] text-slate-400 tabular-nums">{room.beds.length} beds</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {room.beds.map((bed) => (
                        <button
                          key={bed.id}
                          type="button"
                          onClick={() => { setSelectedBed(bed); setAssignResident(''); setTargetBedId(''); }}
                          className={`ezehub-floating-wave-box relative w-20 h-20 rounded-xl border p-1.5 flex flex-col items-center justify-center transition-all hover:shadow-surface ${getBedClasses(bed)}`}
                        >
                          <span className="text-xs font-bold">{bed.label}</span>
                          {bed.resident ? (
                            <span className="text-[10px] font-medium mt-0.5 truncate max-w-full">
                              {bed.resident.name.split(' ')[0]}
                            </span>
                          ) : (
                            <span className="text-[10px] opacity-70 mt-0.5">
                              {bed.status === 'MAINTENANCE' ? 'Maint.' : 'Empty'}
                            </span>
                          )}
                        </button>
                      ))}
                      {room.beds.length === 0 && <p className="text-xs text-slate-400 italic">No beds</p>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Bed Detail / Assign / Transfer Dialog */}
      <Dialog open={!!selectedBed} onOpenChange={(o) => !o && setSelectedBed(null)}>
        <DialogContent>
          {selectedBed && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <DialogTitle>Bed {selectedBed.label}</DialogTitle>
                  <StatusBadge status={selectedBed.status} />
                </div>
                <DialogDescription>
                  {selectedBed.resident ? 'Manage current occupant assignment' : 'Assign an active resident to this bed'}
                </DialogDescription>
              </DialogHeader>

              {selectedBed.resident ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-base shrink-0 ${selectedBed.gender === 'FEMALE' ? 'bg-rose-500' : 'bg-blue-600'}`}>
                      {selectedBed.resident.name.split(' ').map((n) => n[0]).join('')}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-base text-slate-900 dark:text-white truncate">{selectedBed.resident.name}</h4>
                      <p className="text-sm text-slate-500">{selectedBed.resident.phone || 'No phone'}</p>
                      <p className="text-xs text-slate-400">Gender: {selectedBed.resident.gender || 'N/A'}</p>
                    </div>
                  </div>

                  {canTransfer && (
                    <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                      <Label>Transfer to Another Bed</Label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <NativeSelect value={targetBedId} onChange={(e) => setTargetBedId(e.target.value)} className="flex-1">
                          <option value="">Choose available bed...</option>
                          {(availableBeds || []).map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.room?.floor?.building?.name} · {b.room?.name} · Bed {b.label}
                            </option>
                          ))}
                        </NativeSelect>
                        <Button
                          variant="outline"
                          disabled={!targetBedId || transferMutation.isPending}
                          onClick={() => transferMutation.mutate({ residentId: selectedBed.resident.id, toBedId: targetBedId })}
                        >
                          {transferMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
                          Transfer
                        </Button>
                      </div>
                    </div>
                  )}

                  {transferMutation.error && <FormAlert error={transferMutation.error} />}

                  <DialogFooter className="border-t border-slate-100 dark:border-slate-800 pt-3">
                    {canCheckout && (
                      <Button variant="destructive" size="sm" onClick={() => setConfirmCheckout(true)}>
                        <LogOut className="h-4 w-4" /> Check Out Resident
                      </Button>
                    )}
                  </DialogFooter>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
                    <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-2">
                      <Plus className="h-5 w-5 text-slate-500" />
                    </div>
                    <p className="text-sm font-medium text-slate-800 dark:text-white">Bed available</p>
                    <p className="text-xs text-slate-500 mt-0.5">Select an active resident to transfer or assign here.</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Resident *</Label>
                    <NativeSelect value={assignResident} onChange={(e) => setAssignResident(e.target.value)}>
                      <option value="">Choose a resident...</option>
                      {(residents || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.firstName} {r.lastName} — {r.phone} {r.bed ? `(${r.bed?.room?.name} · ${r.bed?.label})` : '(Unassigned)'}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>

                  {assignResident && (
                    <p className="rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-800/50 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                      Assigning transfers the resident to bed <strong>{selectedBed.label}</strong> and releases any previously occupied bed.
                    </p>
                  )}

                  {transferMutation.error && <FormAlert error={transferMutation.error} />}

                  <DialogFooter>
                    <Button variant="outline" onClick={() => setSelectedBed(null)}>Cancel</Button>
                    <Button
                      onClick={() => transferMutation.mutate({ residentId: assignResident, toBedId: selectedBed.id })}
                      disabled={!assignResident || transferMutation.isPending}
                    >
                      {transferMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <User className="h-4 w-4" />}
                      Assign to Bed
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmCheckout}
        onOpenChange={setConfirmCheckout}
        title="Check out resident?"
        description={`Check out ${selectedBed?.resident?.name} from Bed ${selectedBed?.label}? The bed will immediately return to Available status.`}
        confirmText="Confirm Check Out"
        loading={checkoutMutation.isPending}
        onConfirm={() => selectedBed?.resident?.id && checkoutMutation.mutate(selectedBed.resident.id)}
      />
    </div>
  );
}
