import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Shield, Pencil, Trash2, UserCog, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { PasswordInput } from '@/components/shared/PasswordInput';
import { PhoneInput } from '@/components/shared/PhoneInput';
import { FormAlert } from '@/components/shared/FormAlert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailField, SectionTitle } from '@/components/inventory/common';
import { formatDate, formatCurrency } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

const DEPARTMENTS = ['OPERATIONS', 'HOUSEKEEPING', 'SECURITY', 'KITCHEN', 'MAINTENANCE', 'ADMIN'];

const EMPTY = {
  firstName: '', lastName: '', email: '', phone: '', designation: '', department: 'OPERATIONS',
  roleId: '', salary: '0', joiningDate: new Date().toISOString().split('T')[0], password: '', loginEmail: '', status: 'ACTIVE',
};

export default function StaffPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [createLogin, setCreateLogin] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['staff', search, statusFilter, deptFilter, page],
    queryFn: async () =>
      (await api.get('/tenant/staff', {
        params: {
          page,
          limit: 20,
          ...(search && { search }),
          ...(statusFilter && { status: statusFilter }),
          ...(deptFilter && { department: deptFilter }),
        },
      })).data,
  });

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get('/tenant/roles')).data.data,
    enabled: formOpen,
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['staff-detail', selectedId],
    queryFn: async () => (await api.get(`/tenant/staff/${selectedId}`)).data.data,
    enabled: !!selectedId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['staff'] });
    queryClient.invalidateQueries({ queryKey: ['staff-list'] });
    queryClient.invalidateQueries({ queryKey: ['staff-detail', selectedId] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/staff', payload),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setForm(EMPTY);
      setCreateLogin(false);
      toast.success('Staff member added');
    },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => api.put(`/tenant/staff/${id}`, payload),
    onSuccess: () => {
      invalidate();
      setFormOpen(false);
      setEditId(null);
      setForm(EMPTY);
      toast.success('Staff member updated');
    },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/staff/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      setDetailOpen(false);
      toast.success('Staff member removed');
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY);
    setCreateLogin(false);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (s) => {
    setEditId(s.id);
    setFormError('');
    setForm({
      ...EMPTY,
      firstName: s.firstName || '',
      lastName: s.lastName || '',
      email: s.email || '',
      phone: s.phone || '',
      designation: s.designation || '',
      department: s.department || 'OPERATIONS',
      roleId: s.roleId || '',
      salary: String(s.salary ?? 0),
      joiningDate: s.joiningDate ? String(s.joiningDate).slice(0, 10) : EMPTY.joiningDate,
      status: s.status || 'ACTIVE',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.firstName.trim() || !form.lastName.trim()) return setFormError('First and last names are required');
    if (!/^\d{10}$/.test(form.phone.trim())) return setFormError('Phone must be 10 digits');

    if (editId) {
      updateMutation.mutate({
        id: editId,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        designation: form.designation.trim() || null,
        department: form.department,
        salary: parseFloat(form.salary) || 0,
        status: form.status,
      });
      return;
    }

    if (!form.roleId) return setFormError('Please select a role for this staff member');
    if (createLogin && (!form.password || form.password.length < 8)) {
      return setFormError('Login password must be at least 8 characters');
    }

    createMutation.mutate({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      designation: form.designation.trim() || undefined,
      department: form.department,
      salary: parseFloat(form.salary) || 0,
      joiningDate: new Date(form.joiningDate).toISOString(),
      roleId: form.roleId,
      createUserAccount: createLogin,
      loginEmail: createLogin && form.loginEmail.trim() ? form.loginEmail.trim() : undefined,
      password: createLogin ? form.password : undefined,
    });
  };

  const items = data?.data || [];
  const activeMutation = editId ? updateMutation : createMutation;

  return (
    <div>
      <PageHeader
        title="Staff & Team"
        description="Manage wardens, housekeeping, kitchen staff, and portal accounts"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Staff
          </Button>
        }
      />

      <DataToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search name, email, or code..."
        filters={
          <>
            <NativeSelect value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }} className="w-40">
              <option value="">All Departments</option>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </NativeSelect>
            <NativeSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="INACTIVE">Inactive</option>
            </NativeSelect>
          </>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title="No staff members found"
          description="Add wardens, security, or support staff to organize daily operations."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Staff</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((s) => (
                <TableRow
                  key={s.id}
                  className="cursor-pointer"
                  onClick={() => { setSelectedId(s.id); setDetailOpen(true); }}
                >
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    {s.firstName} {s.lastName}
                    {s.employeeCode && <span className="ml-2 text-xs font-mono text-slate-400">{s.employeeCode}</span>}
                  </TableCell>
                  <TableCell>{s.designation || '-'}</TableCell>
                  <TableCell><Badge variant="default">{s.department}</Badge></TableCell>
                  <TableCell>{s.role?.name || '-'}</TableCell>
                  <TableCell className="tabular-nums">{s.phone}</TableCell>
                  <TableCell><StatusBadge status={s.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </Card>
      )}

      {/* Create / Edit Staff Dialog */}
      <Dialog open={formOpen} onOpenChange={(v) => { setFormOpen(v); if (!v) setEditId(null); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Staff Member' : 'Add Staff Member'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5"><Label>First Name *</Label><Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Last Name *</Label><Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Email *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Phone (10 digits) *</Label><PhoneInput value={form.phone} onValueChange={(phone) => setForm({ ...form, phone })} required /></div>
              <div className="space-y-1.5"><Label>Designation</Label><Input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Warden, Cook, Guard..." /></div>
              <div className="space-y-1.5">
                <Label>Department</Label>
                <NativeSelect value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </NativeSelect>
              </div>
              {!editId ? (
                <>
                  <div className="space-y-1.5">
                    <Label>Role *</Label>
                    <NativeSelect value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} required>
                      <option value="">Select role...</option>
                      {(roles || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5"><Label>Joining Date</Label><Input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></div>
                </>
              ) : (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <NativeSelect value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_LEAVE">On Leave</option>
                    <option value="INACTIVE">Inactive</option>
                  </NativeSelect>
                </div>
              )}
              <div className="space-y-1.5"><Label>Monthly Salary (₹)</Label><Input type="number" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></div>
            </div>

            {!editId && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">Create portal login account</p>
                      <p className="text-xs text-slate-500">Allow this staff member to sign in with their role permissions</p>
                    </div>
                  </div>
                  <Switch checked={createLogin} onCheckedChange={setCreateLogin} />
                </div>

                {createLogin && (
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>Login Email (optional override)</Label><Input type="email" value={form.loginEmail} onChange={(e) => setForm({ ...form, loginEmail: e.target.value })} placeholder={form.email || 'staff@example.com'} /></div>
                    <div className="space-y-1.5"><Label>Login Password (min 8) *</Label><PasswordInput value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" required /></div>
                  </div>
                )}
              </div>
            )}

            {formError && <FormAlert message={formError} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={activeMutation.isPending}>
                {activeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editId ? 'Save Changes' : 'Add Staff'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Staff Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={(v) => { setDetailOpen(v); if (!v) setSelectedId(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Staff Details</DialogTitle></DialogHeader>
          {detailLoading ? (
            <div className="py-10 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : detailData ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-4">
                <DetailField label="Full Name" value={`${detailData.firstName} ${detailData.lastName}`} />
                <DetailField label="Employee Code" value={detailData.employeeCode} />
                <DetailField label="Email" value={detailData.email} />
                <DetailField label="Phone" value={detailData.phone} />
                <DetailField label="Department" value={detailData.department} />
                <DetailField label="Role" value={detailData.role?.name} />
                <DetailField label="Designation" value={detailData.designation} />
                <DetailField label="Salary" value={formatCurrency(detailData.salary)} />
                <DetailField label="Joined" value={formatDate(detailData.joiningDate)} />
                <DetailField label="Portal Login" value={detailData.tenantUserId ? 'Enabled' : 'Disabled'} />
              </div>

              {detailData.attendance?.length > 0 && (
                <div>
                  <SectionTitle className="mb-2">Recent Attendance ({detailData.attendance.length})</SectionTitle>
                  <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                    {detailData.attendance.slice(0, 5).map((a) => (
                      <div key={a.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span>{formatDate(a.date)}</span>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <DialogFooter className="border-t border-slate-100 dark:border-slate-800 pt-3">
                <Button variant="outline" size="sm" onClick={() => { setDetailOpen(false); openEdit(detailData); }}>
                  <Pencil className="h-3.5 w-3.5" /> Edit Staff
                </Button>
                <Button variant="destructive" size="sm" onClick={() => setDeleteTarget(detailData)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete Staff
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete staff member?"
        description={`Remove ${deleteTarget?.firstName} ${deleteTarget?.lastName} from active staff records?`}
        confirmText="Delete Staff"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
