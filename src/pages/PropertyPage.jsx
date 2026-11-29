import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, ChevronRight, Building2, Layers, DoorOpen, Bed,
  Pencil, Trash2, ArrowLeft, MoreVertical, Loader2, Phone, User, ExternalLink, MapPin, Sparkles,
} from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Skeleton, CardGridSkeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { NativeSelect } from '@/components/ui/select';
import { SpotlightCard } from '@/components/ui/react-bits';
import { errorMessage } from '@/lib/errors';
import { usePermission } from '@/hooks/useFeature';
import { toast } from '@/hooks/useToast';

export default function PropertyPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const floorIdParam = searchParams.get('floor');
  const level = floorIdParam ? 'rooms' : 'floors';

  const canCreateBuilding = usePermission('buildings:create');
  const canUpdateBuilding = usePermission('buildings:update');
  const canFloorsManage = usePermission('floors:manage');
  const canRoomsManage = usePermission('rooms:manage');
  const canBedsManage = usePermission('beds:manage');

  const [dialog, setDialog] = useState(null); // { type }
  const [confirmDelete, setConfirmDelete] = useState(null); // { type, id, name }
  const [bedDetail, setBedDetail] = useState(null);
  const [form, setForm] = useState({});
  const [formError, setFormError] = useState('');
  const [quickPending, setQuickPending] = useState(false);
  const queryClient = useQueryClient();

  const { data: buildingTypes } = useQuery({
    queryKey: ['building-types'],
    queryFn: async () => (await api.get('/tenant/building-types')).data.data,
  });

  const { data: buildings, isLoading: bLoading, error: bError } = useQuery({
    queryKey: ['buildings'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const uniqueBuildingTypes = useMemo(() => {
    const seen = new Map();
    (buildingTypes || []).forEach((bt) => {
      const key = (bt.name || '').trim().toLowerCase();
      if (key && !seen.has(key)) seen.set(key, bt);
    });
    return Array.from(seen.values()).sort((a, b) => {
      const aOther = a.name?.trim().toLowerCase() === 'other';
      const bOther = b.name?.trim().toLowerCase() === 'other';
      if (aOther && !bOther) return 1;
      if (!aOther && bOther) return -1;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [buildingTypes]);

  const selectedBuilding = buildings?.[0] || null;

  const { data: rawFloors, isLoading: fLoading } = useQuery({
    queryKey: ['property-floors', selectedBuilding?.id],
    queryFn: async () => {
      const res = await api.get('/tenant/floors', { params: { buildingId: selectedBuilding.id, limit: 100 } });
      return (res.data.data || []).filter((f) => (f.buildingId ?? f.building?.id) === selectedBuilding.id);
    },
    enabled: !!selectedBuilding,
    staleTime: 0,
  });

  // Sort floors ascending: 0, 1, 2, 3, 4...
  const floors = useMemo(() => {
    return [...(rawFloors || [])].sort((a, b) => Number(a.number ?? 0) - Number(b.number ?? 0));
  }, [rawFloors]);

  const selectedFloor = useMemo(
    () => floors.find((f) => f.id === floorIdParam) || null,
    [floors, floorIdParam]
  );

  const { data: bedMap, isLoading: rLoading } = useQuery({
    queryKey: ['property-bedmap', selectedBuilding?.id, floorIdParam],
    queryFn: async () => (await api.get(`/tenant/bed-map/${selectedBuilding.id}`)).data.data,
    enabled: !!selectedBuilding && !!floorIdParam,
  });

  const { data: floorRoomsMeta } = useQuery({
    queryKey: ['floor-rooms-meta', floorIdParam],
    queryFn: async () => (await api.get('/tenant/rooms', { params: { floorId: floorIdParam, limit: 200 } })).data.data,
    enabled: !!floorIdParam,
  });

  const roomCapacityMap = useMemo(() => {
    const map = {};
    (floorRoomsMeta || []).forEach((r) => {
      if (r?.id) map[r.id] = Number(r.capacity) || 1;
    });
    return map;
  }, [floorRoomsMeta]);

  const closeDialog = () => {
    setDialog(null);
    setForm({});
    setFormError('');
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['buildings'] });
    queryClient.invalidateQueries({ queryKey: ['buildings-list'] });
    queryClient.invalidateQueries({ queryKey: ['onboarding-buildings'] });
    queryClient.invalidateQueries({ queryKey: ['property-floors'] });
    queryClient.invalidateQueries({ queryKey: ['property-bedmap'] });
    queryClient.invalidateQueries({ queryKey: ['floor-rooms-meta'] });
    queryClient.invalidateQueries({ queryKey: ['bed-map'] });
    queryClient.invalidateQueries({ queryKey: ['available-beds'] });
  };

  const createBuilding = useMutation({
    mutationFn: (d) => api.post('/tenant/buildings', d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('PG property created'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const updateBuilding = useMutation({
    mutationFn: ({ id, ...d }) => api.put(`/tenant/buildings/${id}`, d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('PG details updated'); },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const createFloor = useMutation({
    mutationFn: (d) => api.post('/tenant/floors', d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('Floor created'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const updateFloor = useMutation({
    mutationFn: ({ id, ...d }) => api.put(`/tenant/floors/${id}`, d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('Floor updated'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const deleteFloor = useMutation({
    mutationFn: (id) => api.delete(`/tenant/floors/${id}`),
    onSuccess: () => { invalidateAll(); setConfirmDelete(null); toast.success('Floor deleted'); },
    onError: (e) => { setConfirmDelete(null); toast.error('Delete failed', errorMessage(e)); },
  });

  const createRoom = useMutation({
    mutationFn: (d) => api.post('/tenant/rooms', d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('Room created'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const updateRoom = useMutation({
    mutationFn: ({ id, ...d }) => api.put(`/tenant/rooms/${id}`, d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('Room updated'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const deleteRoom = useMutation({
    mutationFn: (id) => api.delete(`/tenant/rooms/${id}`),
    onSuccess: () => { invalidateAll(); setConfirmDelete(null); toast.success('Room deleted'); },
    onError: (e) => { setConfirmDelete(null); toast.error('Delete failed', errorMessage(e)); },
  });

  const createBed = useMutation({
    mutationFn: (d) => api.post('/tenant/beds', d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('Bed added'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const updateBed = useMutation({
    mutationFn: ({ id, ...d }) => api.put(`/tenant/beds/${id}`, d),
    onSuccess: () => { invalidateAll(); closeDialog(); toast.success('Bed updated'); },
    onError: (e) => setFormError(errorMessage(e)),
  });
  const deleteBed = useMutation({
    mutationFn: (id) => api.delete(`/tenant/beds/${id}`),
    onSuccess: () => { invalidateAll(); setConfirmDelete(null); setBedDetail(null); toast.success('Bed deleted'); },
    onError: (e) => { setConfirmDelete(null); toast.error('Cannot delete bed', errorMessage(e)); },
  });

  const openDialog = (type, initial = {}) => {
    setFormError('');
    setForm(initial);
    setDialog({ type });
  };

  const floorData = bedMap?.find((f) => f.id === floorIdParam);

  const enrichedRooms = useMemo(() => {
    return [...(floorData?.rooms || [])]
      .sort((a, b) =>
        String(a.number || a.name || '').localeCompare(String(b.number || b.name || ''), undefined, { numeric: true })
      )
      .map((room) => {
        const cap = Number(room.capacity ?? roomCapacityMap[room.id] ?? room.beds.length) || 1;
        const sortedBeds = [...(room.beds || [])].sort((a, b) =>
          String(a.label || '').localeCompare(String(b.label || ''), undefined, { numeric: true })
        );
        return { ...room, beds: sortedBeds, capacity: cap, isFull: sortedBeds.length >= cap };
      });
  }, [floorData?.rooms, roomCapacityMap]);

  const roomsWithSpace = useMemo(() => enrichedRooms.filter((r) => !r.isFull), [enrichedRooms]);
  const fullRooms = useMemo(() => enrichedRooms.filter((r) => r.isFull), [enrichedRooms]);

  const handleQuickSetup = async () => {
    if (!selectedBuilding?.id) return;
    if (!form.floorName?.trim()) return setFormError('Floor name is required');
    if (!form.roomNumber?.trim()) return setFormError('Room number is required');

    setQuickPending(true);
    setFormError('');
    try {
      const floorRes = await api.post('/tenant/floors', {
        buildingId: selectedBuilding.id,
        name: form.floorName.trim(),
        number: parseInt(form.floorNumber, 10) || 0,
      });
      const floorId = floorRes.data?.data?.id;
      const cap = Math.max(1, Math.min(20, parseInt(form.capacity, 10) || 1));
      const roomRes = await api.post('/tenant/rooms', {
        floorId,
        name: (form.roomName || `Room ${form.roomNumber}`).trim(),
        number: form.roomNumber.trim(),
        capacity: cap,
        rentAmount: 0,
      });
      const roomId = roomRes.data?.data?.id;
      if (roomId) {
        for (let i = 0; i < cap; i++) {
          await api.post('/tenant/beds', {
            roomId,
            label: `${form.roomNumber.trim()}-${String.fromCharCode(65 + i)}`,
            rentAmount: 0,
          });
        }
      }
      invalidateAll();
      closeDialog();
      if (floorId) setSearchParams({ floor: floorId });
      toast.success(`Created ${form.floorName.trim()}, Room ${form.roomNumber.trim()} & ${cap} bed(s)`);
    } catch (err) {
      setFormError(errorMessage(err) || 'Failed to create structure');
    } finally {
      setQuickPending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (dialog.type === 'quick-setup') {
      handleQuickSetup();
      return;
    }
    if (dialog.type === 'add-building') {
      if (!form.buildingTypeId) return setFormError('Please select a PG type');
      createBuilding.mutate({
        buildingTypeId: form.buildingTypeId,
        name: (form.name || '').trim(),
        code: (form.code || '').trim(),
        address: (form.address || '').trim(),
        city: (form.city || '').trim() || undefined,
      });
    } else if (dialog.type === 'edit-building') {
      updateBuilding.mutate({
        id: form.id,
        name: (form.name || '').trim(),
        code: (form.code || '').trim(),
        address: (form.address || '').trim(),
        city: (form.city || '').trim() || undefined,
      });
    } else if (dialog.type === 'add-floor') {
      createFloor.mutate({
        buildingId: selectedBuilding.id,
        name: (form.name || '').trim(),
        number: parseInt(form.number, 10) || 0,
      });
    } else if (dialog.type === 'edit-floor') {
      updateFloor.mutate({
        id: form.id,
        name: (form.name || '').trim(),
        number: parseInt(form.number, 10) || 0,
      });
    } else if (dialog.type === 'add-room') {
      createRoom.mutate({
        floorId: floorIdParam,
        name: (form.name || '').trim(),
        number: (form.number || '').trim(),
        capacity: parseInt(form.capacity, 10) || 1,
        rentAmount: 0,
      });
    } else if (dialog.type === 'edit-room') {
      updateRoom.mutate({
        id: form.id,
        name: (form.name || '').trim(),
        number: (form.number || '').trim(),
        ...(form.capacity ? { capacity: parseInt(form.capacity, 10) } : {}),
      });
    } else if (dialog.type === 'add-bed') {
      if (!form.roomId) return setFormError('Please select a room with available capacity');
      const targetRoom = enrichedRooms.find((r) => r.id === form.roomId);
      if (targetRoom?.isFull) {
        return setFormError(`Room ${targetRoom.number} has already reached its capacity (${targetRoom.capacity} bed${targetRoom.capacity > 1 ? 's' : ''}).`);
      }
      createBed.mutate({
        roomId: form.roomId,
        label: (form.label || '').trim(),
        rentAmount: 0,
      });
    } else if (dialog.type === 'edit-bed') {
      updateBed.mutate({
        id: form.id,
        label: (form.label || '').trim(),
        status: form.status,
      });
    }
  };

  const anyPending =
    quickPending ||
    createBuilding.isPending || updateBuilding.isPending ||
    createFloor.isPending || updateFloor.isPending ||
    createRoom.isPending || updateRoom.isPending ||
    createBed.isPending || updateBed.isPending;

  const deletePending =
    deleteFloor.isPending || deleteRoom.isPending || deleteBed.isPending;

  const getBedClasses = (bed) => {
    if (bed.status === 'AVAILABLE') {
      return 'border-zinc-200 dark:border-amber-500/20 bg-white dark:bg-[#0B0B0E] text-zinc-800 dark:text-zinc-100 hover:border-amber-500/60';
    }
    if (bed.status === 'MAINTENANCE') {
      return 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300';
    }
    if (bed.gender === 'FEMALE') {
      return 'border-rose-500/40 bg-rose-500/12 text-rose-800 dark:text-rose-200';
    }
    if (bed.gender === 'MALE') {
      return 'border-zinc-900 bg-zinc-900 text-amber-300 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200';
    }
    return 'border-zinc-300 dark:border-white/20 bg-zinc-100 dark:bg-white/[0.06] text-zinc-800 dark:text-zinc-200';
  };

  return (
    <div>
      {bError && <FormAlert error={bError} className="mb-4" />}

      {bLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-xl" />
          <CardGridSkeleton count={4} className="xl:grid-cols-4" />
        </div>
      ) : !selectedBuilding ? (
        <>
          <PageHeader
            title="Rooms & Beds"
            description="Configure your single PG property to organize floors, rooms, and beds"
            actions={
              canCreateBuilding && (
                <Button onClick={() => openDialog('add-building', { buildingTypeId: uniqueBuildingTypes[0]?.id || '', name: '', code: '', address: '', city: '' })}>
                  <Plus className="h-4 w-4" /> Configure PG Property
                </Button>
              )
            }
          />
          <EmptyState
            icon={Building2}
            title="PG property not configured yet"
            description="Each admin account sets up one dedicated PG property. Add yours now to manage floors, rooms, and beds."
            action={
              canCreateBuilding && (
                <Button onClick={() => openDialog('add-building', { buildingTypeId: uniqueBuildingTypes[0]?.id || '', name: '', code: '', address: '', city: '' })}>
                  <Plus className="h-4 w-4" /> Configure PG Property
                </Button>
              )
            }
          />
        </>
      ) : (
        <>
          {/* Compact Single-PG Header */}
          <SpotlightCard className="glass-card p-4 mb-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 shrink-0">
                  <Building2 className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                      {selectedBuilding.name}
                    </h2>
                    {selectedBuilding.code && <Badge variant="default" className="font-mono">{selectedBuilding.code}</Badge>}
                    <Badge variant="secondary">Single PG Workspace</Badge>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {[selectedBuilding.address, selectedBuilding.city].filter(Boolean).join(', ') || 'No address set'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {canUpdateBuilding && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      openDialog('edit-building', {
                        id: selectedBuilding.id,
                        buildingTypeId: selectedBuilding.buildingTypeId,
                        name: selectedBuilding.name,
                        code: selectedBuilding.code,
                        address: selectedBuilding.address,
                        city: selectedBuilding.city || '',
                      })
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit PG Details
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => navigate('/bed-map')}>
                  <ExternalLink className="h-3.5 w-3.5" /> Live Bed Map
                </Button>
              </div>
            </div>
          </SpotlightCard>

          <nav aria-label="PG structure breadcrumb" className="flex items-center gap-1.5 mb-4 flex-wrap text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className={`font-medium transition-colors ${level === 'floors' ? 'text-amber-700 dark:text-amber-300' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'}`}
            >
              All Floors
            </button>
            {selectedFloor && level === 'rooms' && (
              <>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
                <span className="font-medium text-amber-700 dark:text-amber-300">{selectedFloor.name} · Rooms &amp; Beds</span>
              </>
            )}
          </nav>

          {/* FLOORS LEVEL */}
          {level === 'floors' && (
            <>
              <PageHeader
                title="Floors & Structure"
                description="Select a floor to manage rooms and bed capacity"
                actions={
                  canFloorsManage && (
                    <div className="flex flex-wrap gap-2">
                      {canRoomsManage && canBedsManage && (
                        <Button
                          variant="outline"
                          onClick={() =>
                            openDialog('quick-setup', {
                              floorName: `Floor ${floors?.length ?? 0}`,
                              floorNumber: String(floors?.length ?? 0),
                              roomNumber: '101',
                              roomName: 'Room 101',
                              capacity: '2',
                            })
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" /> Quick Setup (Floor + Room + Beds)
                        </Button>
                      )}
                      <Button onClick={() => openDialog('add-floor', { name: '', number: String(floors?.length ?? 0) })}>
                        <Plus className="h-4 w-4" /> Add Floor
                      </Button>
                    </div>
                  )
                }
              />
              {fLoading ? (
                <CardGridSkeleton count={4} className="xl:grid-cols-4" />
              ) : !floors?.length ? (
                <EmptyState
                  icon={Layers}
                  title="No floors added yet"
                  description={`Create your first floor, room, and beds together in one step for ${selectedBuilding.name}.`}
                  action={
                    canFloorsManage && (
                      <Button
                        onClick={() =>
                          openDialog('quick-setup', {
                            floorName: 'Ground Floor',
                            floorNumber: '0',
                            roomNumber: '101',
                            roomName: 'Room 101',
                            capacity: '2',
                          })
                        }
                      >
                        <Sparkles className="h-4 w-4" /> Add Floor, Room &amp; Beds
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {floors.map((f) => (
                    <SpotlightCard
                      key={f.id}
                      onClick={() => setSearchParams({ floor: f.id })}
                      className="glass-card p-4 cursor-pointer hover:-translate-y-0.5 hover:border-amber-500/45 hover:shadow-surface transition-all"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                          <Layers className="h-4 w-4" />
                        </div>
                        {canFloorsManage && (
                          <div onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${f.name}`}>
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openDialog('edit-floor', { id: f.id, name: f.name, number: String(f.number) })}>
                                  <Pencil className="h-4 w-4" /> Edit Floor
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-rose-600 focus:text-rose-600"
                                  onClick={() => setConfirmDelete({ type: 'floor', id: f.id, name: f.name })}
                                >
                                  <Trash2 className="h-4 w-4" /> Delete Floor
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 mt-3">{f.name}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        Floor {f.number} · {f._count?.rooms ?? 0} rooms
                      </p>
                    </SpotlightCard>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ROOMS + BEDS LEVEL */}
          {level === 'rooms' && (
            <>
              <PageHeader
                title={selectedFloor?.name || 'Rooms & Beds'}
                description={`${selectedBuilding.name} · Rooms & Bed Capacity`}
                actions={
                  <>
                    <Button variant="outline" onClick={() => setSearchParams({})}>
                      <ArrowLeft className="h-4 w-4" /> All Floors
                    </Button>
                    {canRoomsManage && (
                      <Button variant="outline" onClick={() => openDialog('add-room', { name: '', number: '', capacity: '2' })}>
                        <DoorOpen className="h-4 w-4" /> Add Room
                      </Button>
                    )}
                    {canBedsManage && (
                      <Button
                        onClick={() =>
                          openDialog('add-bed', {
                            roomId: roomsWithSpace[0]?.id || '',
                            label: '',
                          })
                        }
                        disabled={roomsWithSpace.length === 0}
                        title={roomsWithSpace.length === 0 ? 'All rooms on this floor are at full capacity' : undefined}
                      >
                        <Bed className="h-4 w-4" /> Add Bed
                      </Button>
                    )}
                  </>
                }
              />

              <div className="flex items-center gap-4 mb-5 flex-wrap text-xs text-zinc-600 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-white dark:bg-[#0B0B0E] border border-zinc-300 dark:border-amber-500/25" /> Available</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-zinc-900 dark:bg-amber-500/20 border border-zinc-900 dark:border-amber-400" /> Male Resident</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-rose-500/20 border border-rose-400" /> Female Resident</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-amber-500/20 border border-amber-400" /> Maintenance</span>
              </div>

              {rLoading ? (
                <div className="space-y-4">
                  {[1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
                </div>
              ) : !enrichedRooms.length ? (
                <EmptyState
                  icon={DoorOpen}
                  title="No rooms on this floor"
                  description="Create a room first, then add beds inside it up to room capacity."
                  action={
                    canRoomsManage && (
                      <Button onClick={() => openDialog('add-room', { name: '', number: '', capacity: '2' })}>
                        <Plus className="h-4 w-4" /> Add Room
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="space-y-4">
                  {enrichedRooms.map((room) => (
                    <Card key={room.id} className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                            <DoorOpen className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-zinc-950 dark:text-zinc-50 truncate">{room.name}</h4>
                              <Badge variant={room.isFull ? 'success' : 'secondary'}>
                                {room.beds.length}/{room.capacity} Beds {room.isFull ? '· Full' : `· ${room.capacity - room.beds.length} Slot Left`}
                              </Badge>
                            </div>
                            <p className="text-xs text-zinc-500">Room {room.number}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {canBedsManage && (
                            <Button
                              variant="ghost"
                              size="xs"
                              disabled={room.isFull}
                              onClick={() => openDialog('add-bed', { roomId: room.id, label: '' })}
                            >
                              {room.isFull ? 'Room Full' : <><Plus className="h-3.5 w-3.5" /> Bed</>}
                            </Button>
                          )}
                          {canRoomsManage && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`Edit ${room.name}`}
                                onClick={() => openDialog('edit-room', { id: room.id, name: room.name, number: room.number, capacity: String(room.capacity) })}
                              >
                                <Pencil className="h-3.5 w-3.5 text-zinc-500" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`Delete ${room.name}`}
                                onClick={() => setConfirmDelete({ type: 'room', id: room.id, name: room.name })}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {room.beds.map((bed) => (
                          <button
                            key={bed.id}
                            type="button"
                            onClick={() => setBedDetail({ ...bed, roomName: room.name })}
                            className={`ezehub-floating-wave-box relative w-20 h-20 rounded-xl border p-2 flex flex-col items-center justify-center transition-all hover:-translate-y-0.5 hover:shadow-surface ${getBedClasses(bed)}`}
                          >
                            <span className="text-xs font-bold font-mono">{bed.label}</span>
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
                        {room.beds.length === 0 && (
                          <p className="text-xs text-zinc-400 italic py-2">No beds yet — click &quot;+ Bed&quot; above.</p>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* BED DETAIL MODAL */}
      <Dialog open={!!bedDetail} onOpenChange={(o) => !o && setBedDetail(null)}>
        <DialogContent className="max-w-md">
          {bedDetail && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <DialogTitle>Bed {bedDetail.label}</DialogTitle>
                  <StatusBadge status={bedDetail.status} />
                </div>
                <DialogDescription>{bedDetail.roomName} · {selectedFloor?.name}</DialogDescription>
              </DialogHeader>
              {bedDetail.resident ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.03] p-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                      <User className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-950 dark:text-zinc-50 truncate">{bedDetail.resident.name}</p>
                      <p className="text-xs text-zinc-500 flex items-center gap-1 mt-0.5">
                        <Phone className="h-3 w-3" /> {bedDetail.resident.phone || '-'}
                      </p>
                      <p className="text-xs text-zinc-400 mt-0.5">Gender: {bedDetail.resident.gender || 'N/A'}</p>
                    </div>
                  </div>
                  {canBedsManage && (
                    <div className="flex flex-wrap gap-2 justify-end">
                      <Button variant="outline" size="sm" onClick={() => { setBedDetail(null); navigate('/bed-map'); }}>
                        <ExternalLink className="h-3.5 w-3.5" /> Open Bed Map
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    This bed is currently {bedDetail.status === 'MAINTENANCE' ? 'under maintenance' : 'available for assignment'}.
                  </p>
                  {canBedsManage && (
                    <div className="flex flex-wrap gap-2 justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const target = bedDetail;
                          setBedDetail(null);
                          openDialog('edit-bed', { id: target.id, label: target.label, status: target.status });
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit Bed
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setConfirmDelete({ type: 'bed', id: bedDetail.id, name: bedDetail.label })}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Bed
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* FORM DIALOGS */}
      <Dialog open={!!dialog} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog?.type === 'quick-setup' && 'Quick Add Floor, Room & Beds'}
              {dialog?.type === 'add-building' && 'Configure PG Property'}
              {dialog?.type === 'edit-building' && 'Edit PG Details'}
              {dialog?.type === 'add-floor' && 'Add Floor'}
              {dialog?.type === 'edit-floor' && 'Edit Floor'}
              {dialog?.type === 'add-room' && 'Add Room'}
              {dialog?.type === 'edit-room' && 'Edit Room'}
              {dialog?.type === 'add-bed' && 'Add Bed'}
              {dialog?.type === 'edit-bed' && 'Edit Bed'}
            </DialogTitle>
            {dialog?.type === 'quick-setup' && (
              <DialogDescription>
                Create your floor, initial room, and auto-provision beds in one step.
              </DialogDescription>
            )}
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {dialog?.type === 'quick-setup' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Floor Name *</Label>
                    <Input value={form.floorName || ''} onChange={(e) => setForm({ ...form, floorName: e.target.value })} required placeholder="Ground Floor" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Floor Number *</Label>
                    <Input type="number" min="0" value={form.floorNumber ?? '0'} onChange={(e) => setForm({ ...form, floorNumber: e.target.value })} required />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-200/70 dark:border-white/[0.07] pt-3">
                  <div className="space-y-1.5">
                    <Label>Room Number *</Label>
                    <Input
                      value={form.roomNumber || ''}
                      onChange={(e) => setForm({ ...form, roomNumber: e.target.value, roomName: e.target.value ? `Room ${e.target.value}` : '' })}
                      required
                      placeholder="101"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Room Name *</Label>
                    <Input value={form.roomName || ''} onChange={(e) => setForm({ ...form, roomName: e.target.value })} required placeholder="Room 101" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Beds (Capacity) *</Label>
                    <Input type="number" min="1" max="20" value={form.capacity || '2'} onChange={(e) => setForm({ ...form, capacity: e.target.value })} required />
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Beds ({form.roomNumber || '101'}-A, {form.roomNumber || '101'}-B...) will be created automatically. Monthly rent is set when checking in residents.
                </p>
              </div>
            )}

            {(dialog?.type === 'add-building' || dialog?.type === 'edit-building') && (
              <>
                {dialog.type === 'add-building' && (
                  <div className="space-y-1.5">
                    <Label>PG Type *</Label>
                    <NativeSelect
                      value={form.buildingTypeId || ''}
                      onChange={(e) => setForm({ ...form, buildingTypeId: e.target.value })}
                      required
                    >
                      <option value="">Select type...</option>
                      {uniqueBuildingTypes.map((bt) => (
                        <option key={bt.id} value={bt.id}>{bt.name}</option>
                      ))}
                    </NativeSelect>
                    {uniqueBuildingTypes.find((b) => b.id === form.buildingTypeId)?.name?.trim().toLowerCase() === 'other' && (
                      <div className="pt-2 space-y-1.5">
                        <Label>Custom Property Category *</Label>
                        <Input
                          value={form.customCategory || ''}
                          onChange={(e) => setForm({ ...form, customCategory: e.target.value })}
                          placeholder="e.g. Studio Co-living, Student Residency..."
                          required
                        />
                      </div>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>PG Name *</Label>
                    <Input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Royal Men's PG" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Code *</Label>
                    <Input value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} required placeholder="PG-01" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Address *</Label>
                  <Input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} required placeholder="123 Main St" />
                </div>
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Bengaluru" />
                </div>
              </>
            )}

            {(dialog?.type === 'add-floor' || dialog?.type === 'edit-floor') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Floor Name *</Label>
                  <Input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Ground Floor" />
                </div>
                <div className="space-y-1.5">
                  <Label>Floor Number *</Label>
                  <Input type="number" min="0" value={form.number ?? ''} onChange={(e) => setForm({ ...form, number: e.target.value })} required />
                </div>
              </div>
            )}

            {(dialog?.type === 'add-room' || dialog?.type === 'edit-room') && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Room Name *</Label>
                    <Input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Room 201" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Room Number *</Label>
                    <Input value={form.number || ''} onChange={(e) => setForm({ ...form, number: e.target.value })} required placeholder="201" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Sharing Capacity (Max Beds)</Label>
                  <Input type="number" min="1" max="20" value={form.capacity || '1'} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
                </div>
              </div>
            )}

            {(dialog?.type === 'add-bed' || dialog?.type === 'edit-bed') && (
              <div className="space-y-3">
                {dialog.type === 'add-bed' && (
                  <div className="space-y-1.5">
                    <Label>Room *</Label>
                    <NativeSelect value={form.roomId || ''} onChange={(e) => setForm({ ...form, roomId: e.target.value })} required>
                      <option value="">Select room with open slots...</option>
                      {roomsWithSpace.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.number}) — {r.beds.length}/{r.capacity} beds
                        </option>
                      ))}
                    </NativeSelect>
                    {fullRooms.length > 0 && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Full rooms excluded: {fullRooms.map((r) => `${r.number} (${r.beds.length}/${r.capacity})`).join(', ')}
                      </p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Bed Label *</Label>
                    <Input value={form.label || ''} onChange={(e) => setForm({ ...form, label: e.target.value })} required placeholder="A1" />
                  </div>
                  {dialog.type === 'edit-bed' && (
                    <div className="space-y-1.5">
                      <Label>Status</Label>
                      <NativeSelect value={form.status || 'AVAILABLE'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                        <option value="AVAILABLE">Available</option>
                        <option value="MAINTENANCE">Maintenance</option>
                      </NativeSelect>
                    </div>
                  )}
                </div>
              </div>
            )}

            {formError && <FormAlert message={formError} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>Cancel</Button>
              <Button type="submit" disabled={anyPending}>
                {anyPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {dialog?.type?.startsWith('edit') ? 'Save Changes' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.type || 'item'}?`}
        description={`Are you sure you want to delete "${confirmDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        loading={deletePending}
        onConfirm={() => {
          if (!confirmDelete) return;
          if (confirmDelete.type === 'floor') deleteFloor.mutate(confirmDelete.id);
          else if (confirmDelete.type === 'room') deleteRoom.mutate(confirmDelete.id);
          else if (confirmDelete.type === 'bed') deleteBed.mutate(confirmDelete.id);
        }}
      />
    </div>
  );
}
