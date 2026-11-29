import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Wrench, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailField, SectionTitle } from '@/components/inventory/common';
import { formatDate, formatCurrency } from '@/lib/utils';
import { errorMessage, fieldErrors } from '@/lib/errors';
import { useFeature } from '@/hooks/useFeature';
import { FEATURE } from '@/lib/features';
import { toast } from '@/hooks/useToast';

export default function MaintenancePage() {
  const hasStaff = useFeature(FEATURE.STAFF);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [page, setPage] = useState(1);

  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [form, setForm] = useState({
    buildingId: '', title: '', description: '', category: 'GENERAL', priority: 'MEDIUM',
    scheduledDate: '', assignedStaffId: '',
  });
  const [updateForm, setUpdateForm] = useState({ assignedStaffId: '', cost: '', notes: '', scheduledDate: '' });
  const [errors, setErrors] = useState({});
  const queryClient = useQueryClient();

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const { data: staffList } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/tenant/staff', { params: { limit: 100 } })).data.data,
    enabled: hasStaff && (open || detailOpen),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['maintenance', page, statusFilter, priorityFilter, buildingFilter],
    queryFn: async () =>
      (await api.get('/tenant/maintenance', {
        params: {
          page,
          limit: 20,
          ...(statusFilter && { status: statusFilter }),
          ...(priorityFilter && { priority: priorityFilter }),
          ...(buildingFilter && { buildingId: buildingFilter }),
        },
      })).data,
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['maintenance-detail', selectedId],
    queryFn: async () => (await api.get(`/tenant/maintenance/${selectedId}`)).data.data,
    enabled: !!selectedId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['maintenance'] });
    queryClient.invalidateQueries({ queryKey: ['maintenance-detail', selectedId] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/maintenance', payload),
    onSuccess: () => {
      invalidate();
      setOpen(false);
      setForm({ buildingId: '', title: '', description: '', category: 'GENERAL', priority: 'MEDIUM', scheduledDate: '', assignedStaffId: '' });
      setErrors({});
      toast.success('Maintenance request created');
    },
    onError: (err) => setErrors(fieldErrors(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => api.put(`/tenant/maintenance/${id}`, payload),
    onSuccess: () => {
      invalidate();
      toast.success('Maintenance request updated');
    },
    onError: (err) => toast.error('Update failed', errorMessage(err)),
  });

  const items = data?.data || [];

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrors({});
    if (!form.buildingId) return setErrors({ buildingId: 'Please select a building' });
    if (form.title.trim().length < 3) return setErrors({ title: 'Title must be at least 3 characters' });
    if (form.description.trim().length < 10) return setErrors({ description: 'Description must be at least 10 characters' });

    createMutation.mutate({
      buildingId: form.buildingId,
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      priority: form.priority,
      ...(form.scheduledDate && { scheduledDate: new Date(form.scheduledDate).toISOString() }),
      ...(form.assignedStaffId && { assignedStaffId: form.assignedStaffId }),
    });
  };

  return (
    <div>
      <PageHeader
        title="Maintenance"
        description="Schedule, assign, and complete property repair work"
        actions={
          <Button onClick={() => { setErrors({}); setOpen(true); }}>
            <Plus className="h-4 w-4" /> New Request
          </Button>
        }
      />

      <DataToolbar
        filters={
          <>
            <NativeSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
              <option value="">All Statuses</option>
              {['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </NativeSelect>
            <NativeSelect value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }} className="w-36">
              <option value="">All Priorities</option>
              {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </NativeSelect>
            <NativeSelect value={buildingFilter} onChange={(e) => { setBuildingFilter(e.target.value); setPage(1); }} className="w-40">
              <option value="">All Buildings</option>
              {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </NativeSelect>
          </>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No maintenance requests"
          description="Log plumbing, electrical, or facility maintenance tickets here."
          action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New Request</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Property / Staff</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead className="text-right">Quick Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((m) => (
                <TableRow
                  key={m.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedId(m.id);
                    setUpdateForm({
                      assignedStaffId: m.assignedStaffId || '',
                      cost: m.cost ? String(m.cost) : '',
                      notes: m.notes || '',
                      scheduledDate: m.scheduledDate ? String(m.scheduledDate).slice(0, 10) : '',
                    });
                    setDetailOpen(true);
                  }}
                >
                  <TableCell className="font-medium text-slate-900 dark:text-white">{m.title}</TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {m.building?.name || '-'}
                    {m.assignedStaff && <span className="block text-slate-400">Assigned: {m.assignedStaff.firstName} {m.assignedStaff.lastName}</span>}
                  </TableCell>
                  <TableCell className="text-xs">{m.category}</TableCell>
                  <TableCell><StatusBadge status={m.priority} /></TableCell>
                  <TableCell><StatusBadge status={m.status} /></TableCell>
                  <TableCell className="tabular-nums">{formatDate(m.scheduledDate)}</TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    {m.status === 'PENDING' && (
                      <Button variant="outline" size="xs" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: m.id, status: 'IN_PROGRESS' })}>
                        Start
                      </Button>
                    )}
                    {m.status === 'IN_PROGRESS' && (
                      <Button variant="success" size="xs" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: m.id, status: 'COMPLETED' })}>
                        Complete
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </Card>
      )}

      {/* Create Request Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Maintenance Request</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Building *</Label>
              <NativeSelect value={form.buildingId} onChange={(e) => setForm({ ...form, buildingId: e.target.value })} required>
                <option value="">Select building</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
              {errors.buildingId && <p className="text-xs text-rose-600">{errors.buildingId}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input placeholder="e.g. Water heater repair on 3rd floor" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              {errors.title && <p className="text-xs text-rose-600">{errors.title}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <NativeSelect value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {['GENERAL', 'PLUMBING', 'ELECTRICAL', 'CARPENTRY', 'APPLIANCE', 'PAINTING', 'CLEANING', 'SECURITY', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <NativeSelect value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Scheduled Date</Label>
                <Input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} />
              </div>
              {hasStaff && (
                <div className="space-y-1.5">
                  <Label>Assign Staff</Label>
                  <NativeSelect value={form.assignedStaffId} onChange={(e) => setForm({ ...form, assignedStaffId: e.target.value })}>
                    <option value="">Unassigned</option>
                    {(staffList || []).map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                  </NativeSelect>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Description *</Label>
              <Textarea placeholder="Describe what needs repair (min 10 characters)..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
              {errors.description && <p className="text-xs text-rose-600">{errors.description}</p>}
            </div>

            {createMutation.error && Object.keys(errors).length === 0 && <FormAlert error={createMutation.error} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail & Edit Dialog */}
      <Dialog open={detailOpen} onOpenChange={(v) => { setDetailOpen(v); if (!v) setSelectedId(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{detailData?.title || 'Maintenance Request'}</DialogTitle>
            {detailData && <DialogDescription>{detailData.building?.name} · {detailData.category}</DialogDescription>}
          </DialogHeader>
          {detailLoading ? (
            <div className="py-10 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : detailData ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3.5">
                <DetailField label="Priority" value={<StatusBadge status={detailData.priority} />} />
                <DetailField label="Status" value={<StatusBadge status={detailData.status} />} />
                <DetailField label="Scheduled" value={formatDate(detailData.scheduledDate)} />
                <DetailField label="Completed" value={formatDate(detailData.completedAt)} />
              </div>

              <div>
                <SectionTitle className="mb-1">Description</SectionTitle>
                <p className="text-sm text-slate-700 dark:text-slate-300">{detailData.description}</p>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                <SectionTitle className="mb-1">Update Work Order</SectionTitle>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {hasStaff && (
                    <div className="space-y-1">
                      <Label className="text-xs">Assigned Staff</Label>
                      <NativeSelect value={updateForm.assignedStaffId} onChange={(e) => setUpdateForm({ ...updateForm, assignedStaffId: e.target.value })}>
                        <option value="">Unassigned</option>
                        {(staffList || []).map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                      </NativeSelect>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs">Scheduled Date</Label>
                    <Input type="date" value={updateForm.scheduledDate} onChange={(e) => setUpdateForm({ ...updateForm, scheduledDate: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Cost (₹)</Label>
                    <Input type="number" min="0" value={updateForm.cost} onChange={(e) => setUpdateForm({ ...updateForm, cost: e.target.value })} placeholder={detailData.cost ? String(detailData.cost) : '0'} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Completion Notes</Label>
                    <Input value={updateForm.notes} onChange={(e) => setUpdateForm({ ...updateForm, notes: e.target.value })} placeholder="Parts replaced..." />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        id: selectedId,
                        ...(updateForm.assignedStaffId && { assignedStaffId: updateForm.assignedStaffId }),
                        ...(updateForm.cost && { cost: Number(updateForm.cost) }),
                        ...(updateForm.notes && { notes: updateForm.notes }),
                        ...(updateForm.scheduledDate && { scheduledDate: new Date(updateForm.scheduledDate).toISOString() }),
                      })
                    }
                  >
                    Save Work Order
                  </Button>
                  {detailData.status === 'PENDING' && (
                    <Button size="sm" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: selectedId, status: 'IN_PROGRESS' })}>
                      Start Work
                    </Button>
                  )}
                  {detailData.status !== 'COMPLETED' && detailData.status !== 'CANCELLED' && (
                    <Button
                      size="sm"
                      variant="success"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: selectedId,
                          status: 'COMPLETED',
                          ...(updateForm.cost && { cost: Number(updateForm.cost) }),
                          ...(updateForm.notes && { notes: updateForm.notes }),
                        })
                      }
                    >
                      Mark Completed
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
