import { useEffect, useMemo, useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, LogOut, Pencil, ArrowRightLeft, Upload, Users,
  LayoutGrid, List, Loader2, ExternalLink, Trash2,
} from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { PhoneInput } from '@/components/shared/PhoneInput';
import { FormAlert } from '@/components/shared/FormAlert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CardGridSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SpotlightCard } from '@/components/ui/react-bits';
import { DetailField, SectionTitle } from '@/components/inventory/common';
import { formatDate, formatCurrency, getInitials } from '@/lib/utils';
import { errorMessage, fieldErrors } from '@/lib/errors';
import { useFeature, usePermission } from '@/hooks/useFeature';
import { FEATURE } from '@/lib/features';
import { toast } from '@/hooks/useToast';

const initialForm = {
  bedId: '', firstName: '', lastName: '', email: '', phone: '', gender: 'MALE',
  dateOfBirth: '', bloodGroup: '', foodPreference: '',
  occupation: '', company: '', college: '',
  idProofType: '', idProofNumber: '',
  emergencyContactName: '', emergencyContactPhone: '', emergencyContactRelation: '',
  parentName: '', parentPhone: '',
  vehicleNumber: '', parkingSlot: '',
  monthlyRent: '', depositAmount: '0', advanceRent: '0', notes: '',
};

const AVATAR_TONES = [
  'bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950', 'bg-amber-700', 'bg-zinc-800', 'bg-stone-800',
];
/** Newest image document that looks like a profile photo (older check-ins stored the photo as a document). */
function photoFromDocs(docs) {
  const images = (docs || []).filter((d) => (d.mimeType || '').startsWith('image/') || d.type === 'IMAGE');
  return images.find((d) => /photo|profile|selfie|picture/i.test(d.name || ''))?.url || '';
}

/** Resident photo, or coloured initials when there is no photo or it fails to load. */
function ResidentAvatar({ resident, fallbackUrl, size = 'w-14 h-14', text = 'text-base', className = '' }) {
  const [broken, setBroken] = useState(false);
  const photo = resident.profilePhoto || fallbackUrl || '';
  useEffect(() => { setBroken(false); }, [photo]);
  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt={`${resident.firstName} ${resident.lastName}`}
        onError={() => setBroken(true)}
        className={`${size} rounded-full object-cover shrink-0 ring-2 ring-amber-500/30 shadow-xs ${className}`}
      />
    );
  }
  return (
    <div className={`${size} rounded-full flex items-center justify-center shrink-0 text-white font-semibold shadow-xs ${text} ${avatarTone(resident.firstName + resident.lastName)} ${className}`}>
      {getInitials(resident.firstName, resident.lastName)}
    </div>
  );
}

const avatarTone = (name) => AVATAR_TONES[(name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length];

const ID_PROOF_PLACEHOLDERS = {
  AADHAR: '1234 5678 9012',
  PAN: 'ABCDE1234F',
  PASSPORT: 'A1234567',
  DRIVING_LICENSE: 'KA01 20200012345',
  VOTER_ID: 'ABC1234567',
  COLLEGE_ID: 'CLG-2026-001',
  OFFICE_ID: 'EMP-1024',
};

const DOB_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const DOB_YEARS = Array.from({ length: new Date().getFullYear() - 1940 + 1 }, (_, i) => String(new Date().getFullYear() - i));
const DOB_DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));

export default function ResidentsPage() {
  const hasDocuments = useFeature(FEATURE.DOCUMENTS);
  const canCreate = usePermission('residents:create');
  const canUpdate = usePermission('residents:update');
  const canTransfer = usePermission('residents:transfer');
  const canCheckout = usePermission('residents:checkout');
  const canDelete = usePermission('residents:delete');
  const canBedsManage = usePermission('beds:manage');
  const canDocs = usePermission('documents:manage');

  // Photos saved as documents by older check-ins. One request, mapped by resident (newest first).
  const { data: photoDocs } = useQuery({
    queryKey: ['resident-photo-docs'],
    queryFn: async () => (await api.get('/tenant/documents', { params: { limit: 100 } })).data.data,
    enabled: hasDocuments && canDocs,
    staleTime: 60000,
  });
  const photoByResident = useMemo(() => {
    const map = {};
    (photoDocs || []).forEach((d) => {
      if (!d.residentId || map[d.residentId]) return;
      const url = photoFromDocs([d]);
      if (url) map[d.residentId] = url;
    });
    return map;
  }, [photoDocs]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [hasVehicle, setHasVehicle] = useState(false);
  const [errors, setErrors] = useState({});
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [proofFiles, setProofFiles] = useState([]);
  const photoRef = useRef(null);
  const fileRef = useRef(null);

  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [transferBedId, setTransferBedId] = useState('');
  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const docUploadRef = useRef(null);
  const queryClient = useQueryClient();

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['residents', search, statusFilter, buildingFilter, page],
    queryFn: async () =>
      (await api.get('/tenant/residents', {
        params: {
          page,
          limit: 24,
          ...(search && { search }),
          ...(statusFilter !== 'ALL' && { status: statusFilter }),
          ...(buildingFilter && { buildingId: buildingFilter }),
        },
      })).data,
  });

  const { data: availableBeds } = useQuery({
    queryKey: ['available-beds'],
    queryFn: async () => (await api.get('/tenant/beds', { params: { status: 'AVAILABLE', limit: 200 } })).data.data,
    enabled: formOpen || detailOpen,
  });

  const sortedAvailableBeds = useMemo(() => {
    return [...(availableBeds || [])].sort((a, b) => {
      const fa = Number(a.room?.floor?.number ?? 0);
      const fb = Number(b.room?.floor?.number ?? 0);
      if (fa !== fb) return fa - fb;
      const rCmp = String(a.room?.number || a.room?.name || '').localeCompare(
        String(b.room?.number || b.room?.name || ''),
        undefined,
        { numeric: true, sensitivity: 'base' }
      );
      if (rCmp !== 0) return rCmp;
      return String(a.label || '').localeCompare(String(b.label || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });
  }, [availableBeds]);

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['resident-detail', selectedId],
    queryFn: async () => (await api.get(`/tenant/residents/${selectedId}`)).data.data,
    enabled: !!selectedId,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['residents'] });
    queryClient.invalidateQueries({ queryKey: ['resident-detail'] });
    queryClient.invalidateQueries({ queryKey: ['available-beds'] });
    queryClient.invalidateQueries({ queryKey: ['bed-map'] });
    queryClient.invalidateQueries({ queryKey: ['finance-summary'] });
    queryClient.invalidateQueries({ queryKey: ['finance-income'] });
    queryClient.invalidateQueries({ queryKey: ['tenant-dashboard'] });
  };

  const uploadResidentFiles = async (residentId) => {
    const hasPendingFiles = Boolean(photoFile) || proofFiles.length > 0;
    if (!hasPendingFiles || !residentId) return;
    const uploads = [];
    // The profile photo belongs to the resident record itself (no Documents add-on needed).
    if (photoFile) {
      const pfd = new FormData();
      pfd.append('file', photoFile);
      uploads.push(
        api.post(`/tenant/residents/${residentId}/photo`, pfd, { headers: { 'Content-Type': 'multipart/form-data' } })
          .catch((err) => {
            // Older backend without the photo endpoint: keep the photo as a "Profile Photo" document.
            if (err.response?.status !== 404 || !hasDocuments || !canDocs) throw err;
            const dfd = new FormData();
            dfd.append('file', photoFile);
            dfd.append('name', `Profile Photo - ${form.firstName} ${form.lastName}`);
            dfd.append('entityType', 'RESIDENT');
            dfd.append('residentId', residentId);
            return api.post('/tenant/documents/upload', dfd, { headers: { 'Content-Type': 'multipart/form-data' } });
          })
      );
    }
    // ID proofs are stored as documents, which need the Documents add-on.
    if (proofFiles.length > 0 && (!hasDocuments || !canDocs)) {
      toast.info('Profile saved; ID proof upload skipped', 'Enable the Documents module to store ID proofs.');
    }
    (hasDocuments && canDocs ? proofFiles : []).forEach((file) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', `${form.idProofType || 'ID Proof'} - ${form.firstName} ${form.lastName}`);
      fd.append('entityType', 'RESIDENT');
      fd.append('residentId', residentId);
      uploads.push(api.post('/tenant/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }));
    });
    const results = await Promise.allSettled(uploads);
    queryClient.invalidateQueries({ queryKey: ['resident-photo-docs'] });
    queryClient.invalidateQueries({ queryKey: ['resident-detail'] });
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed > 0) {
      toast.warning('Resident saved, but some files failed to upload', `${failed} of ${uploads.length} upload(s) did not complete.`);
    }
  };

  const syncBedRent = async (bedId) => {
    if (!bedId || form.monthlyRent === '') return;
    const rentNum = parseFloat(form.monthlyRent);
    if (Number.isNaN(rentNum) || rentNum < 0) return;
    try {
      await api.put(`/tenant/beds/${bedId}`, { rentAmount: rentNum });
    } catch {
      // Ignore if role lacks property.beds.manage permission
    }
  };

  const createMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await api.post('/tenant/residents', payload);
      const created = response.data?.data;
      await Promise.all([
        syncBedRent(created?.bedId || payload.bedId),
        uploadResidentFiles(created?.id),
      ]);
      return response;
    },
    onSuccess: () => {
      invalidateAll();
      setFormOpen(false);
      setForm(initialForm);
      setPhotoFile(null);
      setPhotoPreview('');
      setProofFiles([]);
      setErrors({});
      toast.success('Resident checked in');
    },
    onError: (err) => setErrors(fieldErrors(err)),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload, bedId }) => {
      const response = await api.put(`/tenant/residents/${id}`, payload);
      await Promise.all([
        syncBedRent(bedId),
        uploadResidentFiles(id),
      ]);
      return response;
    },
    onSuccess: () => {
      invalidateAll();
      setFormOpen(false);
      setEditId(null);
      setForm(initialForm);
      setPhotoFile(null);
      setPhotoPreview('');
      setProofFiles([]);
      setErrors({});
      toast.success('Resident profile updated');
    },
    onError: (err) => setErrors(fieldErrors(err)),
  });

  const transferMutation = useMutation({
    mutationFn: ({ id, toBedId }) => api.post(`/tenant/residents/${id}/transfer`, { toBedId }),
    onSuccess: () => {
      invalidateAll();
      setTransferBedId('');
      toast.success('Bed transferred');
    },
    onError: (err) => toast.error('Transfer failed', errorMessage(err)),
  });

  const checkoutMutation = useMutation({
    mutationFn: ({ id, notes }) =>
      api.post(`/tenant/residents/${id}/checkout`, {
        checkOutDate: new Date().toISOString(),
        ...(notes?.trim() && { notes: notes.trim() }),
      }),
    onSuccess: () => {
      invalidateAll();
      setCheckoutTarget(null);
      setCheckoutNotes('');
      if (selectedId === checkoutTarget?.id) setDetailOpen(false);
      toast.success('Resident checked out');
    },
    onError: (err) => toast.error('Checkout failed', errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/residents/${id}`),
    onSuccess: () => {
      invalidateAll();
      setDeleteTarget(null);
      setDetailOpen(false);
      toast.success('Resident deleted');
    },
    onError: (err) => toast.error('Delete failed', errorMessage(err)),
  });

  const uploadDocMutation = useMutation({
    mutationFn: ({ residentId, file }) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', file.name);
      fd.append('entityType', 'RESIDENT');
      fd.append('residentId', residentId);
      return api.post('/tenant/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resident-detail', selectedId] });
      toast.success('Document uploaded');
    },
    onError: (err) => toast.error('Upload failed', errorMessage(err)),
  });

  const openCreate = () => {
    setEditId(null);
    setForm(initialForm);
    setHasVehicle(false);
    setPhotoFile(null);
    setPhotoPreview('');
    setProofFiles([]);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (r) => {
    setEditId(r.id);
    setErrors({});
    setPhotoFile(null);
    setPhotoPreview(r.profilePhoto || '');
    setProofFiles([]);
    const vehicleEnabled = Boolean(r.vehicleDetails?.[0]?.number || r.parkingSlot);
    setHasVehicle(vehicleEnabled);
    setForm({
      ...initialForm,
      bedId: r.bedId || '',
      firstName: r.firstName || '',
      lastName: r.lastName || '',
      email: r.email || '',
      phone: r.phone || '',
      gender: r.gender || 'MALE',
      dateOfBirth: r.dateOfBirth ? String(r.dateOfBirth).slice(0, 10) : '',
      bloodGroup: r.bloodGroup || '',
      foodPreference: r.foodPreference || '',
      occupation: r.occupation || '',
      company: r.company || '',
      college: r.college || '',
      idProofType: r.idProofType || '',
      idProofNumber: r.idProofNumber || '',
      emergencyContactName: r.emergencyContact?.name || '',
      emergencyContactPhone: r.emergencyContact?.phone || '',
      emergencyContactRelation: r.emergencyContact?.relation || '',
      parentName: r.parentDetails?.name || '',
      parentPhone: r.parentDetails?.phone || '',
      vehicleNumber: r.vehicleDetails?.[0]?.number || '',
      parkingSlot: r.parkingSlot || '',
      monthlyRent: r.bed?.rentAmount != null && Number(r.bed.rentAmount) > 0 ? String(r.bed.rentAmount) : '',
      depositAmount: String(r.depositAmount ?? 0),
      advanceRent: String(r.advanceRent ?? 0),
      notes: r.notes || '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors({});
    if (!form.firstName.trim()) return setErrors({ firstName: 'First name is required' });
    if (!form.lastName.trim()) return setErrors({ lastName: 'Last name is required' });
    if (!/^\d{10}$/.test(form.phone.trim())) return setErrors({ phone: 'Phone must be 10 digits' });

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: form.phone.trim(),
      gender: form.gender,
      depositAmount: parseFloat(form.depositAmount) || 0,
      advanceRent: parseFloat(form.advanceRent) || 0,
    };

    if (!editId && form.bedId) payload.bedId = form.bedId;
    if (form.email.trim()) payload.email = form.email.trim();
    if (form.dateOfBirth) payload.dateOfBirth = new Date(form.dateOfBirth).toISOString();
    if (form.bloodGroup) payload.bloodGroup = form.bloodGroup;
    if (form.foodPreference) payload.foodPreference = form.foodPreference;
    if (form.occupation.trim()) payload.occupation = form.occupation.trim();
    if (form.company.trim()) payload.company = form.company.trim();
    if (form.college.trim()) payload.college = form.college.trim();
    if (form.idProofType) payload.idProofType = form.idProofType;
    if (form.idProofNumber.trim()) payload.idProofNumber = form.idProofNumber.trim();
    if (hasVehicle && form.parkingSlot.trim()) payload.parkingSlot = form.parkingSlot.trim();
    if (form.notes.trim()) payload.notes = form.notes.trim();

    if (form.emergencyContactName.trim() || form.emergencyContactPhone.trim()) {
      payload.emergencyContact = {
        name: form.emergencyContactName.trim(),
        phone: form.emergencyContactPhone.trim(),
        relation: form.emergencyContactRelation.trim(),
      };
    }
    if (form.parentName.trim() || form.parentPhone.trim()) {
      payload.parentDetails = { name: form.parentName.trim(), phone: form.parentPhone.trim() };
    }
    if (hasVehicle && form.vehicleNumber.trim()) {
      payload.vehicleDetails = [{ number: form.vehicleNumber.trim() }];
    } else if (editId && !hasVehicle) {
      payload.vehicleDetails = [];
    }

    if (editId) {
      updateMutation.mutate({ id: editId, payload, bedId: form.bedId });
    } else {
      createMutation.mutate(payload);
    }
  };

  const residents = data?.data || [];
  const pagination = data?.pagination;
  const activeMutation = editId ? updateMutation : createMutation;

  return (
    <div>
      <PageHeader
        title="Residents"
        description="Manage resident check-ins, profiles, bed transfers, and check-outs"
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Check In Resident
            </Button>
          )
        }
      />

      <DataToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search name, phone, or email..."
        filters={
          <>
            <Tabs value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <TabsList>
                <TabsTrigger value="ACTIVE">Active</TabsTrigger>
                <TabsTrigger value="CHECKED_OUT">Checked Out</TabsTrigger>
                <TabsTrigger value="ALL">All</TabsTrigger>
              </TabsList>
            </Tabs>
            {(buildings || []).length > 1 && (
              <NativeSelect
                value={buildingFilter}
                onChange={(e) => { setBuildingFilter(e.target.value); setPage(1); }}
                className="w-44"
                aria-label="Filter by building"
              >
                <option value="">All Buildings</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            )}
          </>
        }
        actions={
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
            <Button
              type="button"
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="xs"
              aria-label="Card view"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              size="xs"
              aria-label="Table view"
              onClick={() => setViewMode('table')}
            >
              <List className="h-3.5 w-3.5" />
            </Button>
          </div>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {isLoading ? (
        viewMode === 'grid' ? <CardGridSkeleton count={8} className="sm:grid-cols-2 lg:grid-cols-4" /> : <TableSkeleton rows={8} cols={6} />
      ) : residents.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No residents found"
          description={search ? 'Try adjusting your search or building filter.' : 'Check in your first resident to get started.'}
          action={
            canCreate && !search && (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Check In Resident
              </Button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <Card className="overflow-hidden">
          <div className="p-4 sm:p-5 grid gap-4 grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {residents.map((r) => (
              <SpotlightCard
                key={r.id}
                onClick={() => { setSelectedId(r.id); setDetailOpen(true); }}
                className="rounded-xl border border-zinc-200 dark:border-amber-500/15 bg-white dark:bg-[#0d0d11]/90 p-4 cursor-pointer hover:border-amber-500/45 hover:shadow-surface transition-all flex flex-col items-center text-center relative"
              >
                {r.status === 'ACTIVE' && canCheckout && (
                  <button
                    type="button"
                    aria-label={`Check out ${r.firstName} ${r.lastName}`}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-zinc-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 transition-colors z-10"
                    onClick={(e) => { e.stopPropagation(); setCheckoutTarget(r); setCheckoutNotes(''); }}
                    title="Check out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                )}

                <ResidentAvatar resident={r} fallbackUrl={photoByResident[r.id]} size="w-14 h-14" className="mb-3" />

                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 truncate max-w-full">
                  {r.firstName} {r.lastName}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">{r.phone}</p>
                <div className="mt-2.5 flex items-center gap-1.5 flex-wrap justify-center">
                  <StatusBadge status={r.status} />
                  {r.bed && (
                    <span className="rounded-md bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-amber-300">
                      {r.bed.room?.number} · {r.bed.label}
                    </span>
                  )}
                </div>
              </SpotlightCard>
            ))}
          </div>
          <Pagination pagination={pagination} onPage={setPage} />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Resident</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {residents.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => { setSelectedId(r.id); setDetailOpen(true); }}>
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    {r.firstName} {r.lastName}
                    {r.email && <p className="text-xs text-slate-400 font-normal">{r.email}</p>}
                  </TableCell>
                  <TableCell className="tabular-nums">{r.phone}</TableCell>
                  <TableCell className="text-xs text-slate-600 dark:text-slate-400">
                    {r.bed ? `${r.bed.room?.floor?.building?.name || ''} · ${r.bed.room?.name || ''} · ${r.bed.label}` : 'Unassigned'}
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDate(r.checkInDate)}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1">
                      {canUpdate && (
                        <Button variant="ghost" size="icon" aria-label="Edit resident" onClick={() => openEdit(r)}>
                          <Pencil className="h-4 w-4 text-slate-500" />
                        </Button>
                      )}
                      {r.status === 'ACTIVE' && canCheckout && (
                        <Button variant="ghost" size="icon" aria-label="Check out resident" onClick={() => { setCheckoutTarget(r); setCheckoutNotes(''); }}>
                          <LogOut className="h-4 w-4 text-rose-500" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination pagination={pagination} onPage={setPage} />
        </Card>
      )}

      {/* Check-in / Edit Resident Dialog */}
      <Dialog open={formOpen} onOpenChange={(v) => { setFormOpen(v); if (!v) setEditId(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Resident' : 'Check-in Resident'}</DialogTitle>
            <DialogDescription>
              {editId ? 'Update resident profile details.' : 'Assign an available bed and record resident KYC details.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5">
            {!editId && (
              <div className="space-y-1.5">
                <SectionTitle className="mb-1">Bed Assignment</SectionTitle>
                <NativeSelect
                  value={form.bedId}
                  onChange={(e) => {
                    const bid = e.target.value;
                    const chosenBed = sortedAvailableBeds.find((b) => b.id === bid);
                    setForm((prev) => ({
                      ...prev,
                      bedId: bid,
                      monthlyRent: chosenBed && Number(chosenBed.rentAmount) > 0 ? String(chosenBed.rentAmount) : prev.monthlyRent,
                    }));
                  }}
                >
                  <option value="">Assign bed later (optional)</option>
                  {sortedAvailableBeds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.room?.floor?.name} · {b.room?.name} ({b.label}){Number(b.rentAmount) > 0 ? ` — ${formatCurrency(b.rentAmount)}/mo` : ''}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}

            {/* Profile Photo Upload */}
            <div className="flex items-center gap-4 rounded-xl border border-zinc-200/80 dark:border-amber-500/15 bg-zinc-50/70 dark:bg-white/[0.02] p-3.5">
              {photoPreview ? (
                <img src={photoPreview} alt="Resident preview" className="h-14 w-14 rounded-full object-cover ring-2 ring-amber-500/40 shrink-0" />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-900 dark:bg-white/[0.08] text-amber-300 font-semibold text-sm shrink-0">
                  {getInitials(form.firstName, form.lastName) || 'PH'}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <Label className="text-xs">Profile Photo</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={photoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setPhotoFile(f);
                        setPhotoPreview(URL.createObjectURL(f));
                      }
                    }}
                  />
                  <Button type="button" variant="outline" size="xs" onClick={() => photoRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" /> {photoPreview ? 'Change Photo' : 'Upload Photo'}
                  </Button>
                  {photoPreview && (
                    <Button type="button" variant="ghost" size="xs" onClick={() => { setPhotoFile(null); setPhotoPreview(''); }}>
                      Remove
                    </Button>
                  )}
                </div>
                {!hasDocuments && <p className="text-[11px] text-zinc-400">Preview ready (enable Documents add-on to store in cloud).</p>}
              </div>
            </div>

            <div>
              <SectionTitle>Personal Details</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>First Name *</Label>
                  <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
                  {errors.firstName && <p className="text-xs text-rose-600">{errors.firstName}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Last Name *</Label>
                  <Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
                  {errors.lastName && <p className="text-xs text-rose-600">{errors.lastName}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Phone (10 digits) *</Label>
                  <PhoneInput value={form.phone} onValueChange={(phone) => setForm({ ...form, phone })} required />
                  {errors.phone && <p className="text-xs text-rose-600">{errors.phone}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Gender</Label>
                  <NativeSelect value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Date of Birth</Label>
                  {(() => {
                    const [y = '', m = '', d = ''] = (form.dateOfBirth || '').split('-');
                    const setDobPart = (part, val) => {
                      const nextY = part === 'y' ? val : (y || '2000');
                      const nextM = part === 'm' ? val : (m || '01');
                      const nextD = part === 'd' ? val : (d || '01');
                      if (!val && part === 'y') { setForm({ ...form, dateOfBirth: '' }); return; }
                      setForm({ ...form, dateOfBirth: `${nextY}-${nextM}-${nextD}` });
                    };
                    return (
                      <div className="grid grid-cols-3 gap-2">
                        <NativeSelect aria-label="Birth Day" value={d} onChange={(e) => setDobPart('d', e.target.value)}>
                          <option value="">Day</option>
                          {DOB_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                        </NativeSelect>
                        <NativeSelect aria-label="Birth Month" value={m} onChange={(e) => setDobPart('m', e.target.value)}>
                          <option value="">Month</option>
                          {DOB_MONTHS.map((mon, idx) => (
                            <option key={mon} value={String(idx + 1).padStart(2, '0')}>{mon}</option>
                          ))}
                        </NativeSelect>
                        <NativeSelect aria-label="Birth Year" value={y} onChange={(e) => setDobPart('y', e.target.value)}>
                          <option value="">Year</option>
                          {DOB_YEARS.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
                        </NativeSelect>
                      </div>
                    );
                  })()}
                </div>
                <div className="space-y-1.5">
                  <Label>Blood Group</Label>
                  <NativeSelect value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}>
                    <option value="">Select</option>
                    {['A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'].map((bg) => (
                      <option key={bg} value={bg}>{bg.replace('_', ' ')}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label>Food Preference</Label>
                  <NativeSelect value={form.foodPreference} onChange={(e) => setForm({ ...form, foodPreference: e.target.value })}>
                    <option value="">Select</option>
                    {['VEGETARIAN', 'NON_VEGETARIAN', 'VEGAN', 'JAIN'].map((fp) => (
                      <option key={fp} value={fp}>{fp.replace('_', ' ')}</option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
            </div>

            <div>
              <SectionTitle>Occupation &amp; Education</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Occupation</Label>
                  <NativeSelect
                    value={form.occupation}
                    onChange={(e) => {
                      const occ = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        occupation: occ,
                        company: occ === 'WORKING' ? prev.company : '',
                        college: occ === 'STUDENT' ? prev.college : '',
                      }));
                    }}
                  >
                    <option value="">Select occupation...</option>
                    <option value="WORKING">Working</option>
                    <option value="STUDENT">Student</option>
                    <option value="GUEST">Guest</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label>Company</Label>
                  <Input
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    disabled={form.occupation !== 'WORKING'}
                    placeholder={form.occupation === 'WORKING' ? 'e.g. Infosys, TCS...' : 'Available for Working'}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>College</Label>
                  <Input
                    value={form.college}
                    onChange={(e) => setForm({ ...form, college: e.target.value })}
                    disabled={form.occupation !== 'STUDENT'}
                    placeholder={form.occupation === 'STUDENT' ? 'e.g. RV College...' : 'Available for Student'}
                  />
                </div>
              </div>
            </div>

            <div>
              <SectionTitle>ID Proof</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>ID Proof Type</Label>
                  <NativeSelect value={form.idProofType} onChange={(e) => setForm({ ...form, idProofType: e.target.value })}>
                    <option value="">Select</option>
                    <option value="AADHAR">Aadhar Card</option>
                    <option value="PAN">PAN Card</option>
                    <option value="PASSPORT">Passport</option>
                    <option value="DRIVING_LICENSE">Driving License</option>
                    <option value="VOTER_ID">Voter ID</option>
                    <option value="COLLEGE_ID">College ID</option>
                    <option value="OFFICE_ID">Office ID</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label>ID Number</Label>
                  <Input
                    value={form.idProofNumber}
                    onChange={(e) => setForm({ ...form, idProofNumber: e.target.value })}
                    placeholder={ID_PROOF_PLACEHOLDERS[form.idProofType] || 'Select ID type first...'}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Upload ID Proof (PDF / Photos)</Label>
                  <Input
                    type="file"
                    ref={fileRef}
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setProofFiles(Array.from(e.target.files || []))}
                  />
                  {proofFiles.length > 0 && <p className="text-xs text-amber-600 dark:text-amber-400">{proofFiles.length} file(s) ready to upload</p>}
                </div>
              </div>
            </div>

            <div>
              <SectionTitle>Emergency & Parent Contact</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5"><Label>Emergency Name</Label><Input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Emergency Phone</Label><PhoneInput value={form.emergencyContactPhone} onValueChange={(v) => setForm({ ...form, emergencyContactPhone: v })} /></div>
                <div className="space-y-1.5"><Label>Relation</Label><Input value={form.emergencyContactRelation} onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })} placeholder="Father, Mother..." /></div>
                <div className="space-y-1.5"><Label>Parent Name</Label><Input value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Parent Phone</Label><PhoneInput value={form.parentPhone} onValueChange={(v) => setForm({ ...form, parentPhone: v })} /></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <SectionTitle className="mb-0">Vehicle &amp; Advance Deposit</SectionTitle>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                  <Switch
                    checked={hasVehicle}
                    onCheckedChange={(checked) => {
                      setHasVehicle(checked);
                      if (!checked) setForm((prev) => ({ ...prev, vehicleNumber: '', parkingSlot: '' }));
                    }}
                  />
                  Has Vehicle / Parking
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {hasVehicle && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Vehicle Number</Label>
                      <Input value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} placeholder="KA-01-AB-1234" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Parking Slot</Label>
                      <Input value={form.parkingSlot} onChange={(e) => setForm({ ...form, parkingSlot: e.target.value })} placeholder="P-12" />
                    </div>
                  </>
                )}
                <div className="space-y-1.5">
                  <Label>Monthly Rent (₹)</Label>
                  <Input type="number" min="0" value={form.monthlyRent} onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })} placeholder="e.g. 8500" />
                </div>
                <div className="space-y-1.5">
                  <Label>Advance Deposit Amount (₹)</Label>
                  <Input type="number" min="0" value={form.depositAmount} onChange={(e) => setForm({ ...form, depositAmount: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Advance Rent (₹)</Label>
                  <Input type="number" min="0" value={form.advanceRent} onChange={(e) => setForm({ ...form, advanceRent: e.target.value })} />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                Any non-zero Advance Deposit or Advance Rent is automatically logged into your Finance Income ledger upon check-in.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Any additional notes..." />
            </div>

            {activeMutation.error && Object.keys(errors).length === 0 && <FormAlert error={activeMutation.error} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={activeMutation.isPending}>
                {activeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editId ? 'Save Changes' : 'Check In Resident'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Resident Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={(v) => { setDetailOpen(v); if (!v) { setSelectedId(null); setTransferBedId(''); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Resident Profile</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="py-10 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading profile...
            </div>
          ) : detailData ? (
            <div className="space-y-5">
              {/* Top Profile Summary Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <ResidentAvatar resident={detailData} fallbackUrl={photoFromDocs(detailData.documents) || photoByResident[detailData.id]} size="w-12 h-12" text="text-base" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-base text-slate-900 dark:text-white truncate">
                        {detailData.firstName} {detailData.lastName}
                      </h3>
                      <StatusBadge status={detailData.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{detailData.phone} {detailData.email ? `· ${detailData.email}` : ''}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {canUpdate && (
                    <Button variant="outline" size="xs" onClick={() => openEdit(detailData)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                  {detailData.status === 'ACTIVE' && canCheckout && (
                    <Button variant="destructive" size="xs" onClick={() => { setCheckoutTarget(detailData); setCheckoutNotes(''); }}>
                      <LogOut className="h-3.5 w-3.5" /> Check Out
                    </Button>
                  )}
                  {canDelete && (
                    <Button variant="ghost" size="xs" onClick={() => setDeleteTarget(detailData)}>
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  )}
                </div>
              </div>

              <Tabs defaultValue="overview">
                <TabsList>
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="documents">Documents ({detailData.documents?.length || 0})</TabsTrigger>
                  <TabsTrigger value="history">Payments & History</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-5">
                  <div>
                    <SectionTitle>Stay & Location</SectionTitle>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <DetailField label="Building" value={detailData.bed?.room?.floor?.building?.name} />
                      <DetailField label="Floor" value={detailData.bed?.room?.floor?.name} />
                      <DetailField label="Room" value={detailData.bed?.room?.name} />
                      <DetailField label="Bed" value={detailData.bed?.label} />
                    </div>
                    {detailData.status === 'ACTIVE' && canTransfer && (
                      <div className="mt-3 flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <NativeSelect value={transferBedId} onChange={(e) => setTransferBedId(e.target.value)} className="flex-1">
                          <option value="">Transfer to available bed...</option>
                          {sortedAvailableBeds.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.room?.floor?.name} · {b.room?.name} · Bed {b.label}
                            </option>
                          ))}
                        </NativeSelect>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!transferBedId || transferMutation.isPending}
                          onClick={() => transferMutation.mutate({ id: detailData.id, toBedId: transferBedId })}
                        >
                          {transferMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
                          Transfer Bed
                        </Button>
                      </div>
                    )}
                  </div>

                  <div>
                    <SectionTitle>Personal & Occupation</SectionTitle>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <DetailField label="Gender" value={detailData.gender} />
                      <DetailField label="Date of Birth" value={formatDate(detailData.dateOfBirth)} />
                      <DetailField label="Blood Group" value={detailData.bloodGroup?.replace('_', ' ')} />
                      <DetailField label="Food Preference" value={detailData.foodPreference?.replace('_', ' ')} />
                      <DetailField label="Occupation" value={detailData.occupation} />
                      <DetailField label="Company / College" value={detailData.company || detailData.college} />
                      <DetailField label="ID Proof" value={detailData.idProofType ? `${detailData.idProofType} (${detailData.idProofNumber || '-'})` : '-'} />
                      <DetailField label="Advance Deposit" value={formatCurrency(detailData.depositAmount)} />
                      <DetailField label="Advance Rent" value={formatCurrency(detailData.advanceRent)} />
                      <DetailField label="Check-in Date" value={formatDate(detailData.checkInDate)} />
                      {detailData.checkOutDate && <DetailField label="Check-out Date" value={formatDate(detailData.checkOutDate)} />}
                    </div>
                  </div>

                  <div>
                    <SectionTitle>Emergency & Parent</SectionTitle>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <DetailField label="Emergency Contact" value={detailData.emergencyContact?.name} />
                      <DetailField label="Emergency Phone" value={detailData.emergencyContact?.phone} />
                      <DetailField label="Relation" value={detailData.emergencyContact?.relation} />
                      <DetailField label="Parent Name" value={detailData.parentDetails?.name} />
                      <DetailField label="Parent Phone" value={detailData.parentDetails?.phone} />
                      <DetailField label="Vehicle / Parking" value={[detailData.vehicleDetails?.[0]?.number, detailData.parkingSlot].filter(Boolean).join(' · ') || '-'} />
                    </div>
                  </div>

                  {detailData.notes && (
                    <div>
                      <SectionTitle>Notes</SectionTitle>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{detailData.notes}</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="documents" className="space-y-4">
                  {hasDocuments && canDocs && (
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-500">Attach KYC or signed rental documents to this profile.</p>
                      <input
                        ref={docUploadRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadDocMutation.mutate({ residentId: detailData.id, file });
                          e.target.value = '';
                        }}
                      />
                      <Button size="sm" variant="outline" disabled={uploadDocMutation.isPending} onClick={() => docUploadRef.current?.click()}>
                        {uploadDocMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        Upload Document
                      </Button>
                    </div>
                  )}
                  {(detailData.documents || []).length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-400">No documents attached yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                      {detailData.documents.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between px-4 py-3 text-sm">
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{doc.name || 'Document'}</span>
                          <a href={doc.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline shrink-0">
                            View <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="history" className="space-y-4">
                  <div>
                    <SectionTitle>Recent Payments</SectionTitle>
                    {(detailData.payments || []).length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">No payments recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                        {detailData.payments.map((p) => (
                          <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                            <div>
                              <p className="font-medium tabular-nums">{formatCurrency(p.amount)}</p>
                              <p className="text-xs text-slate-400">{p.method} · {formatDate(p.paidAt || p.createdAt)}</p>
                            </div>
                            <StatusBadge status={p.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Confirm Check-out Dialog */}
      <ConfirmDialog
        open={!!checkoutTarget}
        onOpenChange={(o) => !o && setCheckoutTarget(null)}
        title="Check out resident?"
        description={`Confirm check-out for ${checkoutTarget?.firstName} ${checkoutTarget?.lastName}? Their bed will immediately be released as available.`}
        confirmText="Check Out Resident"
        loading={checkoutMutation.isPending}
        onConfirm={() => checkoutTarget && checkoutMutation.mutate({ id: checkoutTarget.id, notes: checkoutNotes })}
      >
        <div className="space-y-1.5 mt-2">
          <Label>Check-out notes (optional)</Label>
          <Input value={checkoutNotes} onChange={(e) => setCheckoutNotes(e.target.value)} placeholder="Key returned, deposit settled..." />
        </div>
      </ConfirmDialog>

      {/* Confirm Soft Delete Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete resident profile?"
        description={`Remove ${deleteTarget?.firstName} ${deleteTarget?.lastName} from active records? If active, they will be checked out first.`}
        confirmText="Delete Resident"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
