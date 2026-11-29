import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Percent, IndianRupee, Trash2, Pencil, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/ui/badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

const EMPTY = {
  name: '',
  description: '',
  type: 'FLAT',
  value: '',
  scope: 'ALL_RESIDENTS',
  category: 'GENERAL',
  startDate: '',
  endDate: '',
  isActive: true,
};

export default function DiscountsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['discounts', page, statusFilter],
    queryFn: async () =>
      (await api.get('/tenant/discounts', {
        params: { page, limit: 20, ...(statusFilter !== '' && { isActive: statusFilter }) },
      })).data,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['discounts'] });

  const createMutation = useMutation({
    mutationFn: (body) => api.post('/tenant/discounts', body),
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      setForm(EMPTY);
      toast.success('Discount created');
    },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }) => api.put(`/tenant/discounts/${id}`, body),
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      setEditId(null);
      setForm(EMPTY);
      toast.success('Discount updated');
    },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/discounts/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success('Discount deleted');
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY);
    setFormError('');
    setDialogOpen(true);
  };

  const openEdit = (d) => {
    setEditId(d.id);
    setFormError('');
    setForm({
      name: d.name || '',
      description: d.description || '',
      type: d.type || 'FLAT',
      value: String(d.value ?? ''),
      scope: d.scope || 'ALL_RESIDENTS',
      category: d.category || 'GENERAL',
      startDate: d.startDate ? String(d.startDate).slice(0, 10) : '',
      endDate: d.endDate ? String(d.endDate).slice(0, 10) : '',
      isActive: Boolean(d.isActive),
    });
    setDialogOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) return setFormError('Discount name is required');
    const numericVal = parseFloat(form.value);
    if (!numericVal || numericVal <= 0) return setFormError('Value must be greater than 0');
    if (form.type === 'PERCENTAGE' && numericVal > 100) return setFormError('Percentage cannot exceed 100%');
    if (!form.startDate) return setFormError('Start date is required');

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      type: form.type,
      value: numericVal,
      scope: form.scope,
      category: form.category.trim() || 'GENERAL',
      startDate: form.startDate,
      endDate: form.endDate || null,
      isActive: form.isActive,
    };

    if (editId) updateMutation.mutate({ id: editId, ...payload });
    else createMutation.mutate(payload);
  };

  const items = data?.data || [];
  const activeMutation = editId ? updateMutation : createMutation;

  return (
    <div>
      <PageHeader
        title="Discounts"
        description="Manage rent discounts, referral credits, and seasonal offers"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create Discount
          </Button>
        }
      />

      <DataToolbar
        filters={
          <NativeSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-40">
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </NativeSelect>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Percent}
          title="No discounts configured"
          description="Create promotional or early-bird rent discounts for residents."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Create Discount</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead>Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    {d.name}
                    {d.description && <p className="text-xs text-slate-400 font-normal truncate max-w-xs">{d.description}</p>}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {d.type === 'FLAT' ? <IndianRupee className="h-3.5 w-3.5" /> : <Percent className="h-3.5 w-3.5" />}
                      {d.type}
                    </span>
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {d.type === 'FLAT' ? formatCurrency(d.value) : `${d.value}%`}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">{d.scope?.replace(/_/g, ' ')}</TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {formatDate(d.startDate)} — {d.endDate ? formatDate(d.endDate) : 'No expiry'}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={Boolean(d.isActive)}
                        onCheckedChange={(checked) => updateMutation.mutate({ id: d.id, isActive: checked })}
                        aria-label={`Toggle ${d.name}`}
                      />
                      <StatusBadge status={d.isActive ? 'ACTIVE' : 'DISABLED'} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button variant="ghost" size="icon" aria-label="Edit discount" onClick={() => openEdit(d)}>
                        <Pencil className="h-4 w-4 text-slate-500" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Delete discount" onClick={() => setDeleteTarget(d)}>
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Discount' : 'Create Discount'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Early Bird Discount" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="10% off on timely monthly settlement" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <NativeSelect value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="FLAT">Flat Amount (₹)</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Value *</Label>
                <Input type="number" min="1" step="any" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required placeholder={form.type === 'FLAT' ? '500' : '10'} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Scope</Label>
                <NativeSelect value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                  <option value="ALL_RESIDENTS">All Residents</option>
                  <option value="SPECIFIC_BUILDINGS">Specific Buildings</option>
                  <option value="SPECIFIC_RESIDENTS">Specific Residents</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="GENERAL / EARLY_PAYMENT" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Start Date *</Label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>End Date (Optional)</Label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>

            {formError && <FormAlert message={formError} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={activeMutation.isPending}>
                {activeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editId ? 'Save Changes' : 'Create Discount'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete discount?"
        description={`Delete "${deleteTarget?.name}"? Residents will no longer be able to redeem it.`}
        confirmText="Delete Discount"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
