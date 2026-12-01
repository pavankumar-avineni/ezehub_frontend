import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2, Layers, DoorOpen, CreditCard, CheckCircle2,
  ArrowRight, ArrowLeft, Plus, Trash2, Loader2, Bed, Rocket, X, Pencil, Check,
} from 'lucide-react';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { NativeSelect } from '@/components/ui/select';
import { FormAlert } from '@/components/shared/FormAlert';
import { errorMessage } from '@/lib/errors';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/hooks/useToast';
import { toId, sameId } from '@/lib/ids';

const STEPS = [
  { id: 'welcome', label: 'Welcome', icon: Building2 },
  { id: 'pg', label: 'Property', icon: Building2 },
  { id: 'floors', label: 'Floors', icon: Layers },
  { id: 'rooms', label: 'Rooms & Beds', icon: DoorOpen },
  { id: 'payment', label: 'Payments', icon: CreditCard },
  { id: 'done', label: 'Complete', icon: Rocket },
];

const FLOOR_NUMBERS = [
  { number: 0, defaultName: 'Ground Floor', short: 'Ground Floor' },
  { number: 1, defaultName: '1st Floor', short: '1st Floor' },
  { number: 2, defaultName: '2nd Floor', short: '2nd Floor' },
  { number: 3, defaultName: '3rd Floor', short: '3rd Floor' },
  { number: 4, defaultName: '4th Floor', short: '4th Floor' },
  { number: 5, defaultName: '5th Floor', short: '5th Floor' },
  { number: 6, defaultName: '6th Floor', short: '6th Floor' },
  { number: 7, defaultName: '7th Floor', short: '7th Floor' },
  { number: 8, defaultName: '8th Floor', short: '8th Floor' },
  { number: 9, defaultName: '9th Floor', short: '9th Floor' },
  { number: 10, defaultName: '10th Floor', short: '10th Floor' },
];

const SHARING_PRESETS = [
  { label: 'Single (1 Bed)', capacity: 1 },
  { label: '2 Sharing', capacity: 2 },
  { label: '3 Sharing', capacity: 3 },
  { label: '4 Sharing', capacity: 4 },
];

const makeCode = (name) => {
  const letters = (name || 'PG').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'EZE';
  return `${letters}-01`;
};

export function OnboardingWizard({ open, onClose, onCompleted }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [stepError, setStepError] = useState('');

  // Step 1/2: Single Building
  const [createdBuilding, setCreatedBuilding] = useState(null);
  const [pgForm, setPgForm] = useState({
    buildingTypeId: '',
    customCategory: '',
    name: user?.tenant?.name || '',
    code: makeCode(user?.tenant?.name || 'PG'),
    address: '',
    city: '',
  });

  // Step 3: Floors (with inline rename + selectable floor numbers 0..10)
  const [floors, setFloors] = useState([
    { name: 'Ground Floor', number: 0 },
    { name: '1st Floor', number: 1 },
  ]);
  const [editingFloorIdx, setEditingFloorIdx] = useState(null);
  const [editingFloorName, setEditingFloorName] = useState('');
  const [customFloorName, setCustomFloorName] = useState('');
  const [customFloorNum, setCustomFloorNum] = useState('2');

  // Step 4: Rooms & Beds (auto-creates beds silently by default; rent handled at resident check-in)
  const [roomDraft, setRoomDraft] = useState({
    floorId: '',
    name: 'Room 101',
    number: '101',
    capacity: 2,
  });
  const [createdRooms, setCreatedRooms] = useState([]);
  const [totalBedsCreated, setTotalBedsCreated] = useState(0);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoomDraft, setEditRoomDraft] = useState({ name: '', number: '', capacity: 1 });

  // Step 5: Payment Info
  const [payForm, setPayForm] = useState({
    paymentUpiId: '',
    paymentAccountHolder: user?.tenant?.name || '',
    paymentBankName: '',
    paymentAccountNumber: '',
    paymentIfscCode: '',
    paymentInstructions: 'Please pay monthly rent on or before the 5th of every month.',
  });

  const { data: buildingTypes } = useQuery({
    queryKey: ['building-types'],
    queryFn: async () => (await api.get('/tenant/building-types')).data.data,
    enabled: open,
  });

  // Deduplicate property categories by normalized name and sort "Other" cleanly to the end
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

  const selectedBuildingType = useMemo(
    () => uniqueBuildingTypes.find((bt) => sameId(bt.id, pgForm.buildingTypeId)),
    [uniqueBuildingTypes, pgForm.buildingTypeId]
  );
  const isOtherSelected = selectedBuildingType?.name?.trim().toLowerCase() === 'other';

  useEffect(() => {
    if (uniqueBuildingTypes.length && !pgForm.buildingTypeId) {
      const preferred =
        uniqueBuildingTypes.find((bt) => bt.name?.toLowerCase().includes('paying guest')) ||
        uniqueBuildingTypes[0];
      if (preferred) setPgForm((prev) => ({ ...prev, buildingTypeId: preferred.id }));
    }
  }, [uniqueBuildingTypes, pgForm.buildingTypeId]);

  useEffect(() => {
    const firstCreatedFloor = floors.find((f) => f.id);
    if (firstCreatedFloor && !roomDraft.floorId) {
      setRoomDraft((prev) => ({ ...prev, floorId: firstCreatedFloor.id }));
    }
  }, [floors, roomDraft.floorId]);

  if (!open) return null;

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);

  const handleSavePG = async (e) => {
    e.preventDefault();
    setStepError('');
    if (!pgForm.buildingTypeId) return setStepError('Please choose a property category.');
    if (isOtherSelected && !pgForm.customCategory.trim()) {
      return setStepError('Please enter your custom property category.');
    }
    if (!pgForm.name.trim()) return setStepError('Please enter your PG / Hostel name.');
    if (!pgForm.address.trim()) return setStepError('Please enter the street address.');

    setSaving(true);
    try {
      const payload = {
        buildingTypeId: toId(pgForm.buildingTypeId),
        name: pgForm.name.trim(),
        code: (pgForm.code || makeCode(pgForm.name)).trim().toUpperCase(),
        address: pgForm.address.trim(),
        ...(pgForm.city.trim() && { city: pgForm.city.trim() }),
      };

      const res = createdBuilding
        ? await api.put(`/tenant/buildings/${createdBuilding.id}`, payload)
        : await api.post('/tenant/buildings', payload);

      setCreatedBuilding(res.data?.data);
      queryClient.invalidateQueries({ queryKey: ['buildings'] });
      queryClient.invalidateQueries({ queryKey: ['buildings-list'] });
      setStep(2);
    } catch (err) {
      setStepError(errorMessage(err) || 'Could not save PG profile');
    } finally {
      setSaving(false);
    }
  };

  // Option B: User can freely select/toggle floor numbers 0, 1, 2, 3... from selection bar
  const togglePresetFloor = (item) => {
    setStepError('');
    const existing = floors.find((f) => Number(f.number) === item.number);
    if (existing) {
      if (existing.id) {
        setStepError(`Floor ${item.number} is already saved. You can rename it inline below.`);
        return;
      }
      setFloors((prev) => prev.filter((f) => Number(f.number) !== item.number));
    } else {
      setFloors((prev) =>
        [...prev, { name: item.defaultName, number: item.number }].sort((a, b) => Number(a.number) - Number(b.number))
      );
    }
  };

  const addCustomFloor = () => {
    const trimmed = customFloorName.trim();
    const num = parseInt(customFloorNum, 10);
    if (Number.isNaN(num) || num < 0) return setStepError('Choose a valid floor number (0 or higher).');
    const resolvedName = trimmed || FLOOR_NUMBERS.find((f) => f.number === num)?.defaultName || `Floor ${num}`;
    const existingIdx = floors.findIndex((f) => Number(f.number) === num);
    if (existingIdx >= 0) {
      // Update label cleanly if user picks 0 or 1 with a custom name while unsaved
      if (!floors[existingIdx].id) {
        setFloors((prev) => prev.map((f, idx) => (idx === existingIdx ? { ...f, name: resolvedName } : f)));
        setCustomFloorName('');
        setStepError('');
        toast.success(`Floor ${num} updated to "${resolvedName}"`);
        return;
      }
      return setStepError(`Floor ${num} is already saved. Use the rename button on its row to edit the name.`);
    }
    setStepError('');
    setFloors((prev) => [...prev, { name: resolvedName, number: num }].sort((a, b) => Number(a.number) - Number(b.number)));
    setCustomFloorName('');
    setCustomFloorNum(String(num + 1));
  };

  const handleRenameFloor = async (idx) => {
    const trimmed = editingFloorName.trim();
    if (!trimmed) return setStepError('Floor name cannot be empty.');
    const target = floors[idx];
    setStepError('');
    if (target.id) {
      setSaving(true);
      try {
        await api.put(`/tenant/floors/${target.id}`, { name: trimmed, number: Number(target.number) });
        setFloors((prev) => prev.map((f, i) => (i === idx ? { ...f, name: trimmed } : f)));
        setEditingFloorIdx(null);
        toast.success('Floor renamed');
      } catch (err) {
        setStepError(errorMessage(err) || 'Failed to rename floor');
      } finally {
        setSaving(false);
      }
    } else {
      setFloors((prev) => prev.map((f, i) => (i === idx ? { ...f, name: trimmed } : f)));
      setEditingFloorIdx(null);
    }
  };

  const handleDeleteFloor = async (idx) => {
    const target = floors[idx];
    if (!target.id) {
      setFloors((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    setSaving(true);
    try {
      await api.delete(`/tenant/floors/${target.id}`);
      setFloors((prev) => prev.filter((_, i) => i !== idx));
      toast.success('Floor removed');
    } catch (err) {
      setStepError(errorMessage(err) || 'Cannot delete floor');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFloors = async () => {
    setStepError('');
    if (!createdBuilding?.id) return setStepError('Please create your PG first.');
    if (floors.length === 0) return setStepError('Add at least one floor to continue.');

    setSaving(true);
    try {
      const nextFloors = [];
      for (const fl of floors) {
        if (fl.id) {
          nextFloors.push(fl);
        } else {
          const res = await api.post('/tenant/floors', {
            buildingId: toId(createdBuilding.id),
            name: fl.name,
            number: Number(fl.number) || 0,
          });
          nextFloors.push(res.data?.data);
        }
      }
      setFloors(nextFloors);
      if (nextFloors[0]?.id) {
        setRoomDraft((prev) => ({ ...prev, floorId: nextFloors[0].id }));
      }
      setStep(3);
    } catch (err) {
      setStepError(errorMessage(err) || 'Failed to save floors');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRoomAndBeds = async (e) => {
    e.preventDefault();
    setStepError('');
    if (toId(roomDraft.floorId) === null) return setStepError('Select a floor first.');
    if (!roomDraft.number.trim()) return setStepError('Enter room number (e.g. 101).');

    setSaving(true);
    try {
      const cap = Math.max(1, Math.min(10, parseInt(roomDraft.capacity, 10) || 1));
      const roomRes = await api.post('/tenant/rooms', {
        floorId: toId(roomDraft.floorId),
        name: (roomDraft.name || `Room ${roomDraft.number}`).trim(),
        number: roomDraft.number.trim(),
        capacity: cap,
        rentAmount: 0,
      });
      const newRoom = roomRes.data?.data;

      // Always auto-create beds up to capacity (default ON behavior, UI toggle omitted per spec)
      let bedsMade = 0;
      if (newRoom?.id) {
        for (let i = 0; i < cap; i++) {
          const label = `${roomDraft.number.trim()}-${String.fromCharCode(65 + i)}`;
          await api.post('/tenant/beds', {
            roomId: newRoom.id,
            label,
            rentAmount: 0,
          });
          bedsMade += 1;
        }
      }

      setCreatedRooms((prev) => [...prev, { ...newRoom, bedsCreated: bedsMade }]);
      setTotalBedsCreated((c) => c + bedsMade);

      const numericPart = parseInt(roomDraft.number, 10);
      const nextNum = Number.isFinite(numericPart) ? String(numericPart + 1) : '';
      setRoomDraft((prev) => ({
        ...prev,
        number: nextNum,
        name: nextNum ? `Room ${nextNum}` : '',
      }));
      toast.success(`Added ${newRoom?.name || roomDraft.number} with ${bedsMade} bed(s)`);
    } catch (err) {
      setStepError(errorMessage(err) || 'Could not add room');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoomEdit = async (room) => {
    if (!editRoomDraft.name.trim() || !editRoomDraft.number.trim()) {
      return setStepError('Room name and number are required.');
    }
    setStepError('');
    setSaving(true);
    try {
      const cap = Math.max(room.bedsCreated || 1, parseInt(editRoomDraft.capacity, 10) || 1);
      await api.put(`/tenant/rooms/${room.id}`, {
        name: editRoomDraft.name.trim(),
        number: editRoomDraft.number.trim(),
        capacity: cap,
      });
      setCreatedRooms((prev) =>
        prev.map((r) => (sameId(r.id, room.id) ? { ...r, name: editRoomDraft.name.trim(), number: editRoomDraft.number.trim(), capacity: cap } : r))
      );
      setEditingRoomId(null);
      toast.success('Room updated');
    } catch (err) {
      setStepError(errorMessage(err) || 'Failed to update room');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePayments = async (skip = false) => {
    setStepError('');
    if (skip) {
      setStep(5);
      return;
    }
    setSaving(true);
    try {
      const hasAny =
        payForm.paymentUpiId.trim() ||
        payForm.paymentBankName.trim() ||
        payForm.paymentAccountNumber.trim();
      if (hasAny) {
        await api.put('/tenant/settings/payment', payForm);
      }
      setStep(5);
    } catch (err) {
      setStepError(errorMessage(err) || 'Could not save payment settings');
    } finally {
      setSaving(false);
    }
  };

  const finishTour = () => {
    queryClient.invalidateQueries({ queryKey: ['buildings'] });
    queryClient.invalidateQueries({ queryKey: ['buildings-list'] });
    queryClient.invalidateQueries({ queryKey: ['onboarding-buildings'] });
    queryClient.invalidateQueries({ queryKey: ['tenant-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['bed-map'] });
    toast.success('Your PG workspace is ready!');
    onCompleted?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-zinc-950/65 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl glass-chrome shadow-elevated overflow-hidden my-auto animate-fade-in">
        {/* Progress bar */}
        <div className="h-[2px] w-full bg-zinc-200/70 dark:bg-white/[0.06]">
          <div
            className="h-full bg-zinc-900 dark:bg-zinc-100 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-zinc-200/70 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold text-xs">
              E
            </div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
              Guided Setup · Step {step + 1} of {STEPS.length}
            </span>
          </div>
          {step < 5 && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-white/[0.06] transition-colors"
            >
              Setup later <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Stepper Strip */}
        <div className="flex items-center gap-1 px-6 py-2.5 bg-zinc-50/70 dark:bg-white/[0.02] border-b border-zinc-200/70 dark:border-white/[0.06] overflow-x-auto">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const active = idx === step;
            const done = idx < step;
            return (
              <div
                key={s.id}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{s.label}</span>
              </div>
            );
          })}
        </div>

        <div className="p-6 sm:p-8">
          {/* STEP 0: WELCOME */}
          {step === 0 && (
            <div className="py-3 space-y-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950">
                <Building2 className="h-6 w-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                  Welcome, {user?.firstName || 'Partner'}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Configure <span className="font-medium text-zinc-900 dark:text-zinc-100">{user?.tenant?.name || 'your PG workspace'}</span> in 4 focused steps.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left pt-1">
                {[
                  { icon: Building2, title: 'PG Profile', sub: 'Name & address' },
                  { icon: Layers, title: 'Floors', sub: 'Number & labels' },
                  { icon: Bed, title: 'Rooms & Beds', sub: 'Sharing capacity' },
                  { icon: CreditCard, title: 'UPI & Bank', sub: 'Rent collection' },
                ].map((item) => (
                  <div key={item.title} className="rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-3">
                    <item.icon className="h-4 w-4 text-zinc-700 dark:text-zinc-300 mb-2" />
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{item.title}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.sub}</p>
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <Button size="lg" onClick={() => setStep(1)} className="px-8">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 1: PG DETAILS */}
          {step === 1 && (
            <form onSubmit={handleSavePG} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Property Details</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Each admin workspace manages one dedicated PG property.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Property Category *</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {uniqueBuildingTypes.map((bt) => {
                    const selected = sameId(pgForm.buildingTypeId, bt.id);
                    return (
                      <button
                        key={bt.id}
                        type="button"
                        onClick={() => setPgForm((p) => ({ ...p, buildingTypeId: bt.id }))}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          selected
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-200 dark:border-white/[0.09] bg-white dark:bg-white/[0.03] hover:border-zinc-400 dark:hover:border-white/25 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {bt.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic custom category input when "Other" is chosen */}
              {isOtherSelected && (
                <div className="space-y-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-white/[0.03] p-3">
                  <Label>Specify Custom Property Category *</Label>
                  <Input
                    value={pgForm.customCategory}
                    onChange={(e) => setPgForm((p) => ({ ...p, customCategory: e.target.value }))}
                    placeholder="e.g. Executive Co-living, Student Residency..."
                    required
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>PG / Building Name *</Label>
                  <Input
                    value={pgForm.name}
                    onChange={(e) => setPgForm((p) => ({ ...p, name: e.target.value, code: createdBuilding ? p.code : makeCode(e.target.value) }))}
                    placeholder="e.g. Royal Men's PG"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Short Code *</Label>
                  <Input
                    value={pgForm.code}
                    onChange={(e) => setPgForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    placeholder="ROY-01"
                    className="font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Street Address *</Label>
                  <Input
                    value={pgForm.address}
                    onChange={(e) => setPgForm((p) => ({ ...p, address: e.target.value }))}
                    placeholder="24th Main, HSR Layout Sector 1"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input
                    value={pgForm.city}
                    onChange={(e) => setPgForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder="Bengaluru"
                  />
                </div>
              </div>

              {stepError && <FormAlert message={stepError} />}

              <div className="flex items-center justify-between pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(0)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save &amp; Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          )}

          {/* STEP 2: FLOORS (with rename + Option B selection bar) */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Set Up Floors</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Toggle floor numbers below, add custom floor labels, or rename any floor inline for <span className="font-medium text-zinc-800 dark:text-zinc-200">{createdBuilding?.name || pgForm.name}</span>.
                </p>
              </div>

              {/* Quick Select Bar (0 and 1 always selectable/toggleable cleanly) */}
              <div className="flex flex-wrap gap-1.5">
                {FLOOR_NUMBERS.slice(0, 6).map((item) => {
                  const active = floors.some((f) => Number(f.number) === item.number);
                  return (
                    <button
                      key={item.number}
                      type="button"
                      onClick={() => togglePresetFloor(item)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                          : 'border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}{item.defaultName}
                    </button>
                  );
                })}
              </div>

              {/* Floor Number Selection Bar + Custom Label */}
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={customFloorName}
                  onChange={(e) => setCustomFloorName(e.target.value)}
                  placeholder="Custom floor name (e.g. Mezzanine, Penthouse)"
                  className="flex-1"
                />
                <NativeSelect
                  value={customFloorNum}
                  onChange={(e) => setCustomFloorNum(e.target.value)}
                  aria-label="Select floor number"
                  className="sm:w-40"
                >
                  {FLOOR_NUMBERS.map((item) => {
                    const isAdded = floors.some((f) => Number(f.number) === item.number);
                    return (
                      <option key={item.number} value={String(item.number)}>
                        {item.short}{isAdded ? ' (In list)' : ''}
                      </option>
                    );
                  })}
                </NativeSelect>
                <Button type="button" variant="outline" onClick={addCustomFloor}>
                  <Plus className="h-4 w-4" /> Add Floor
                </Button>
              </div>

              {/* Floor List with Inline Rename */}
              <div className="rounded-lg border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-white/[0.02] divide-y divide-zinc-100 dark:divide-white/[0.06] max-h-48 overflow-y-auto">
                {floors.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-400">Select or add at least one floor above.</p>
                ) : (
                  floors.map((fl, idx) => {
                    const isEditing = editingFloorIdx === idx;
                    return (
                      <div key={`${fl.number}-${fl.id || idx}`} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <Layers className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                          {isEditing ? (
                            <div className="flex items-center gap-1.5 flex-1">
                              <Input
                                value={editingFloorName}
                                onChange={(e) => setEditingFloorName(e.target.value)}
                                className="h-7 text-xs flex-1"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') { e.preventDefault(); handleRenameFloor(idx); }
                                  if (e.key === 'Escape') setEditingFloorIdx(null);
                                }}
                              />
                              <Button type="button" size="xs" onClick={() => handleRenameFloor(idx)} disabled={saving}>
                                <Check className="h-3.5 w-3.5" /> Save
                              </Button>
                              <Button type="button" variant="ghost" size="xs" onClick={() => setEditingFloorIdx(null)}>
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <>
                              <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">{fl.name}</span>
                              {fl.id && <Badge variant="success">Saved</Badge>}
                            </>
                          )}
                        </div>
                        {!isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => { setEditingFloorIdx(idx); setEditingFloorName(fl.name); }}
                              className="rounded p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                              aria-label={`Rename ${fl.name}`}
                              title="Rename floor"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFloor(idx)}
                              disabled={saving}
                              className="rounded p-1 text-zinc-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                              aria-label={`Remove ${fl.name}`}
                              title="Remove floor"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {stepError && <FormAlert message={stepError} />}

              <div className="flex items-center justify-between pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="button" onClick={handleSaveFloors} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Continue to Rooms <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: ROOMS & BEDS (no Auto-create bed toggle; beds created automatically + room edit option) */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Add Rooms &amp; Sharing</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Configure room sharing and capacity. Monthly rent is set when checking in residents.
                </p>
              </div>

              <form onSubmit={handleAddRoomAndBeds} className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Floor</Label>
                    <NativeSelect
                      value={roomDraft.floorId}
                      onChange={(e) => setRoomDraft((p) => ({ ...p, floorId: toId(e.target.value) ?? '' }))}
                    >
                      {floors.filter((f) => f.id).map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Room Number *</Label>
                    <Input
                      value={roomDraft.number}
                      onChange={(e) => setRoomDraft((p) => ({ ...p, number: e.target.value, name: e.target.value ? `Room ${e.target.value}` : '' }))}
                      placeholder="101"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SHARING_PRESETS.map((p) => (
                      <button
                        key={p.capacity}
                        type="button"
                        onClick={() => setRoomDraft((prev) => ({ ...prev, capacity: p.capacity }))}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors ${
                          Number(roomDraft.capacity) === p.capacity
                            ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                            : 'border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <Button type="submit" size="sm" disabled={saving}>
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <Plus className="h-3.5 w-3.5" /> Add Room
                  </Button>
                </div>
              </form>

              {createdRooms.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {createdRooms.map((r) => {
                    const isEditing = sameId(editingRoomId, r.id);
                    return (
                      <div key={r.id} className="rounded-lg border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] px-3.5 py-2.5 text-xs">
                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              value={editRoomDraft.name}
                              onChange={(e) => setEditRoomDraft((p) => ({ ...p, name: e.target.value }))}
                              placeholder="Room Name"
                              className="h-7 text-xs flex-1 min-w-[110px]"
                            />
                            <Input
                              value={editRoomDraft.number}
                              onChange={(e) => setEditRoomDraft((p) => ({ ...p, number: e.target.value }))}
                              placeholder="No."
                              className="h-7 text-xs w-20"
                            />
                            <Input
                              type="number"
                              min={r.bedsCreated || 1}
                              value={editRoomDraft.capacity}
                              onChange={(e) => setEditRoomDraft((p) => ({ ...p, capacity: e.target.value }))}
                              className="h-7 text-xs w-16"
                              title="Capacity"
                            />
                            <Button type="button" size="xs" onClick={() => handleSaveRoomEdit(r)} disabled={saving}>
                              <Check className="h-3 w-3" /> Save
                            </Button>
                            <Button type="button" variant="ghost" size="xs" onClick={() => setEditingRoomId(null)}>
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                {r.name} ({r.number}) · {r.capacity} sharing
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                                {r.bedsCreated} bed(s) ready
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRoomId(r.id);
                                  setEditRoomDraft({ name: r.name, number: String(r.number), capacity: r.capacity });
                                }}
                                className="rounded p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                                aria-label={`Edit ${r.name}`}
                                title="Edit room"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {stepError && <FormAlert message={stepError} />}

              <div className="flex items-center justify-between pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="button" onClick={() => { setStepError(''); setStep(4); }}>
                  {createdRooms.length ? 'Continue' : 'Skip for now'} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: PAYMENT SETUP */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Rent Collection Details</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Optional: configure UPI or bank transfer details shown inside the Resident App.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>UPI ID</Label>
                  <Input
                    value={payForm.paymentUpiId}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentUpiId: e.target.value }))}
                    placeholder="yourpg@okhdfcbank"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Account Holder Name</Label>
                  <Input
                    value={payForm.paymentAccountHolder}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentAccountHolder: e.target.value }))}
                    placeholder="PG Business Name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Bank Name</Label>
                  <Input
                    value={payForm.paymentBankName}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentBankName: e.target.value }))}
                    placeholder="HDFC Bank"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Account Number</Label>
                  <Input
                    value={payForm.paymentAccountNumber}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentAccountNumber: e.target.value }))}
                    placeholder="50200012345678"
                  />
                </div>
              </div>

              {stepError && <FormAlert message={stepError} />}

              <div className="flex items-center justify-between pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(3)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" onClick={() => handleSavePayments(true)} disabled={saving}>
                    Skip for now
                  </Button>
                  <Button type="button" onClick={() => handleSavePayments(false)} disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save &amp; Finish <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: READY */}
          {step === 5 && (
            <div className="py-4 space-y-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Workspace Configured</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{createdBuilding?.name || pgForm.name}</span> is ready for residents and billing.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                <div className="rounded-lg border border-zinc-200 dark:border-white/[0.08] p-3">
                  <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">1</p>
                  <p className="text-[11px] text-zinc-500">PG Property</p>
                </div>
                <div className="rounded-lg border border-zinc-200 dark:border-white/[0.08] p-3">
                  <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">{floors.filter((f) => f.id).length}</p>
                  <p className="text-[11px] text-zinc-500">Floors</p>
                </div>
                <div className="rounded-lg border border-zinc-200 dark:border-white/[0.08] p-3">
                  <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">{totalBedsCreated}</p>
                  <p className="text-[11px] text-zinc-500">Beds Ready</p>
                </div>
              </div>
              <Button size="lg" onClick={finishTour} className="px-8">
                Open Rooms &amp; Beds <Rocket className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
