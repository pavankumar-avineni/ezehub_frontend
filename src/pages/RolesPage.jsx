import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Shield, Check, X, Key, Pencil, Trash2, ChevronDown, ChevronRight,
  Loader2, Users, Eye, UserPlus, ShieldCheck,
} from 'lucide-react';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { FormAlert } from '@/components/shared/FormAlert';
import { PasswordInput } from '@/components/shared/PasswordInput';
import { PhoneInput } from '@/components/shared/PhoneInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { NativeSelect } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ErrorText, SectionTitle } from '@/components/inventory/common';
import { errorMessage, fieldErrors } from '@/lib/errors';
import { formatDate } from '@/lib/utils';
import { toast } from '@/hooks/useToast';
import { toId, sameId } from '@/lib/ids';

const HIDDEN_PERMISSION_PREFIXES = ['tenants:', 'platform:'];
const isAssignable = (p) => !HIDDEN_PERMISSION_PREFIXES.some((prefix) => (p.code || '').startsWith(prefix));
const isReadPermission = (p) => (p.code || '').endsWith(':read');

function isReadOnlyRole(role) {
  const perms = role?.permissions || [];
  return perms.length > 0 && perms.every((rp) => {
    const code = rp.permission?.code || rp.code || '';
    return code.endsWith(':read');
  });
}

function RoleFormDialog({ open, onOpenChange, role, presetReadOnly = false, assignable, permsByModule }) {
  const isEdit = !!role?.id;
  const [form, setForm] = useState({ name: '', description: '' });
  const [perms, setPerms] = useState([]);
  const queryClient = useQueryClient();

  const readOnlyIds = useMemo(() => (assignable || []).filter(isReadPermission).map((p) => p.id), [assignable]);

  useEffect(() => {
    if (open) {
      if (isEdit) {
        setForm({ name: role.name || '', description: role.description || '' });
        setPerms([]);
      } else if (presetReadOnly) {
        setForm({
          name: 'Read-Only Sub-Admin',
          description: 'View-only IAM role across rooms, residents, complaints, finance & reports',
        });
        setPerms(readOnlyIds);
      } else {
        setForm({ name: '', description: '' });
        setPerms([]);
      }
    }
  }, [open, role, isEdit, presetReadOnly, readOnlyIds]);

  const mutation = useMutation({
    mutationFn: (body) => (isEdit ? api.put(`/tenant/roles/${role.id}`, body) : api.post('/tenant/roles', body)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      onOpenChange(false);
      toast.success(isEdit ? 'Role updated' : 'Role created');
    },
  });
  const errs = fieldErrors(mutation.error);

  const submit = (e) => {
    e.preventDefault();
    const body = { name: form.name.trim(), ...(form.description.trim() && { description: form.description.trim() }) };
    if (isEdit) {
      const patch = {};
      if (body.name !== role.name) patch.name = body.name;
      if ((body.description || '') !== (role.description || '')) patch.description = body.description || '';
      mutation.mutate(patch);
    } else {
      mutation.mutate({ ...body, permissionIds: perms });
    }
  };

  const isDirty = !isEdit || form.name.trim() !== role.name || form.description.trim() !== (role.description || '');

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) mutation.reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? `Edit ${role.name}` : presetReadOnly ? 'Create Read-Only IAM Role' : 'Create Role'}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update role metadata.' : 'Pick individual permissions or apply the 1-click Read-Only preset.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Role Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Read-Only Viewer, Warden, Manager..." required />
              {errs.name && <p className="text-xs text-rose-600">{errs.name}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Summary of responsibilities" />
              {errs.description && <p className="text-xs text-rose-600">{errs.description}</p>}
            </div>
          </div>

          {!isEdit && (
            <div className="border-t border-slate-200/70 dark:border-slate-800 pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Assign Permissions ({perms.length} selected)
                </p>
                <div className="flex items-center gap-1.5">
                  <Button type="button" variant="outline" size="xs" onClick={() => setPerms(readOnlyIds)}>
                    <Eye className="h-3.5 w-3.5 text-emerald-500" /> Read-Only Preset
                  </Button>
                  <Button type="button" variant="ghost" size="xs" onClick={() => setPerms([])}>
                    Clear
                  </Button>
                </div>
              </div>
              {Object.entries(permsByModule).map(([module, list]) => (
                <div key={module}>
                  <div className="flex items-center justify-between mb-1.5">
                    <SectionTitle className="mb-0">{module}</SectionTitle>
                    <button
                      type="button"
                      className="text-xs font-medium text-primary hover:underline"
                      onClick={() => {
                        const ids = list.map((p) => p.id);
                        const all = ids.every((id) => perms.includes(id));
                        setPerms((prev) => (all ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]));
                      }}
                    >
                      {list.every((p) => perms.includes(p.id)) ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                    {list.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer p-2 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:bg-indigo-500/5">
                        <input
                          type="checkbox"
                          checked={perms.includes(p.id)}
                          onChange={() => setPerms((prev) => (prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]))}
                          className="rounded border-slate-300 text-primary"
                        />
                        <span className="text-slate-700 dark:text-slate-300 truncate">{p.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <ErrorText error={mutation.error && !Object.keys(errs).length ? mutation.error : null} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!form.name.trim() || !isDirty || mutation.isPending}>
              {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Role'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SubAdminFormDialog({ open, onOpenChange, targetUser, roles, onNeedReadOnlyRole }) {
  const isEdit = !!targetUser;
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    roleId: '',
  });
  const [formError, setFormError] = useState('');

  const readOnlyRole = useMemo(() => (roles || []).find(isReadOnlyRole), [roles]);

  useEffect(() => {
    if (open) {
      setFormError('');
      if (targetUser) {
        setForm({
          firstName: targetUser.firstName || '',
          lastName: targetUser.lastName || '',
          email: targetUser.email || '',
          phone: targetUser.phone || '',
          password: '',
          roleId: targetUser.roleId || targetUser.role?.id || '',
        });
      } else {
        setForm({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          password: '',
          roleId: readOnlyRole?.id || roles?.find((r) => !r.isSystem)?.id || roles?.[0]?.id || '',
        });
      }
    }
  }, [open, targetUser, roles, readOnlyRole]);

  const mutation = useMutation({
    mutationFn: (body) => (isEdit ? api.put(`/tenant/users/${targetUser.id}`, body) : api.post('/tenant/users', body)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['iam-users'] });
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      onOpenChange(false);
      toast.success(isEdit ? 'Sub-admin updated' : 'Sub-admin account created');
    },
    onError: (err) => setFormError(errorMessage(err) || 'Failed to save user'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.firstName.trim()) return setFormError('First name is required');
    if (!form.lastName.trim()) return setFormError('Last name is required');
    if (!toId(form.roleId)) return setFormError('Select an IAM role');
    if (form.phone && !/^\d{10}$/.test(form.phone)) return setFormError('Phone number must be 10 digits');
    if (!isEdit && form.password.length < 8) return setFormError('Password must be at least 8 characters');
    if (isEdit && form.password && form.password.length < 8) return setFormError('New password must be at least 8 characters');

    if (isEdit) {
      mutation.mutate({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim() || undefined,
        roleId: toId(form.roleId),
        ...(form.password ? { password: form.password } : {}),
      });
    } else {
      mutation.mutate({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        roleId: toId(form.roleId),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${targetUser.firstName} ${targetUser.lastName}` : 'Create Sub-Admin IAM User'}</DialogTitle>
          <DialogDescription>
            Issue a separate dashboard login under your PG organization with strictly scoped role permissions.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>First Name *</Label>
              <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required placeholder="Ayesha" />
            </div>
            <div className="space-y-1.5">
              <Label>Last Name *</Label>
              <Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required placeholder="Khan" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Login Email *</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={isEdit}
                required
                placeholder="viewer@yourpg.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Phone (10 digits)</Label>
              <PhoneInput value={form.phone} onValueChange={(phone) => setForm({ ...form, phone })} />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Assigned IAM Role *</Label>
              {!readOnlyRole && (
                <button
                  type="button"
                  onClick={() => { onOpenChange(false); onNeedReadOnlyRole?.(); }}
                  className="text-xs font-medium text-indigo-600 dark:text-cyan-300 hover:underline"
                >
                  + Create Read-Only Role first
                </button>
              )}
            </div>
            <NativeSelect value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} required>
              <option value="">Choose IAM role...</option>
              {(roles || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}{isReadOnlyRole(r) ? ' (Read-Only)' : r.isSystem ? ' (Full Admin)' : ''}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <Label>{isEdit ? 'Reset Password (optional)' : 'Temporary Password (min 8 chars) *'}</Label>
            <PasswordInput
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!isEdit}
              minLength={8}
              placeholder={isEdit ? 'Leave blank to keep existing password' : '••••••••'}
            />
          </div>

          {formError && <FormAlert message={formError} />}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? 'Save Account' : 'Create Sub-Admin'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function RolesPage() {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const [tab, setTab] = useState('roles');
  const [roleDialog, setRoleDialog] = useState(null); // { role, presetReadOnly }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [expandedRole, setExpandedRole] = useState(null);
  const [permSearch, setPermSearch] = useState('');

  // IAM Sub-admin accounts state
  const [userDialog, setUserDialog] = useState(null); // null | { targetUser }
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data: roles, isLoading: rolesLoading, error: rolesError } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get('/tenant/roles')).data.data,
  });

  const { data: permissions, isLoading: permsLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => (await api.get('/tenant/permissions')).data.data,
  });

  const { data: iamUsers, isLoading: iamLoading, error: iamError } = useQuery({
    queryKey: ['iam-users'],
    queryFn: async () => (await api.get('/tenant/users')).data.data,
    retry: false,
  });

  const updatePermsMutation = useMutation({
    mutationFn: ({ roleId, permissionIds }) => api.put(`/tenant/roles/${roleId}/permissions`, { permissionIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success('Permissions updated');
    },
    onError: (e) => toast.error('Failed to update permissions', errorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/roles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setDeleteTarget(null);
      toast.success('Role deleted');
    },
    onError: (e) => toast.error('Cannot delete role', errorMessage(e)),
  });

  const toggleUserMutation = useMutation({
    mutationFn: ({ id, isActive }) => api.put(`/tenant/users/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['iam-users'] });
      toast.success('Sub-admin status updated');
    },
    onError: (e) => toast.error('Update failed', errorMessage(e)),
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['iam-users'] });
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setDeleteUserTarget(null);
      toast.success('Sub-admin removed');
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const assignable = useMemo(() => (permissions || []).filter(isAssignable), [permissions]);
  const filteredAssignable = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return assignable;
    return assignable.filter((p) => p.name.toLowerCase().includes(q) || p.module?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q));
  }, [assignable, permSearch]);

  const permsByModule = useMemo(
    () => assignable.reduce((acc, p) => { (acc[p.module] ||= []).push(p); return acc; }, {}),
    [assignable]
  );

  const filteredByModule = useMemo(
    () => filteredAssignable.reduce((acc, p) => { (acc[p.module] ||= []).push(p); return acc; }, {}),
    [filteredAssignable]
  );

  const permIdsOf = (role) => role.permissions?.map((rp) => rp.permission?.id || rp.permissionId) || [];
  const hasPermission = (role, permId) => permIdsOf(role).some((id) => sameId(id, permId));

  const togglePermission = (role, permId) => {
    const current = permIdsOf(role).map(toId).filter((id) => id !== null);
    const hidden = new Set((permissions || []).filter((p) => !isAssignable(p)).map((p) => p.id));
    const next = (current.includes(permId) ? current.filter((id) => id !== permId) : [...current, permId]).filter((id) => !hidden.has(id));
    updatePermsMutation.mutate({ roleId: role.id, permissionIds: next });
  };

  const userCount = (role) => (role._count?.tenantUsers || 0) + (role._count?.staffMembers || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & IAM Access"
        description="Define Read-Only or custom roles and manage sub-admin login accounts under your PG organization"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setRoleDialog({ role: null, presetReadOnly: true })}>
              <Eye className="h-4 w-4 text-emerald-500" /> Create Read-Only Role
            </Button>
            <Button variant="outline" onClick={() => setRoleDialog({ role: null, presetReadOnly: false })}>
              <Plus className="h-4 w-4" /> Create Role
            </Button>
            <Button onClick={() => { setTab('users'); setUserDialog({ targetUser: null }); }}>
              <UserPlus className="h-4 w-4" /> Add Sub-Admin
            </Button>
          </div>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="roles">
            <Shield className="h-3.5 w-3.5" /> Roles ({roles?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="h-3.5 w-3.5" /> IAM Sub-Admin Accounts ({iamUsers?.length || 0})
          </TabsTrigger>
        </TabsList>

        {/* ROLES TAB */}
        <TabsContent value="roles" className="space-y-6">
          {rolesError && <FormAlert error={rolesError} />}

          <DataToolbar
            search={permSearch}
            onSearchChange={setPermSearch}
            searchPlaceholder="Filter permissions by name or module..."
          />

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Organization Roles</h2>
            </div>

            {rolesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
              </div>
            ) : (
              <div className="space-y-3">
                {(roles || []).map((role) => {
                  const isExpanded = expandedRole === role.id;
                  const readOnly = isReadOnlyRole(role);
                  return (
                    <Card key={role.id} className="overflow-hidden">
                      <div
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 cursor-pointer hover:bg-zinc-50/80 dark:hover:bg-white/[0.025] transition-colors"
                        onClick={() => setExpandedRole(isExpanded ? null : role.id)}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200 shrink-0">
                            {readOnly ? <Eye className="h-4 w-4 text-emerald-500" /> : <Shield className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-slate-900 dark:text-white">{role.name}</h3>
                              {role.isSystem && <Badge variant="warning">System Role</Badge>}
                              {readOnly && <Badge variant="success">Read-Only IAM</Badge>}
                            </div>
                            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                              {role.code} · {role.permissions?.length || 0} permissions · {userCount(role)} assigned user(s)
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 self-end sm:self-center" onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" disabled={role.isSystem} title={role.isSystem ? 'System roles cannot be edited' : 'Edit role'} onClick={() => setRoleDialog({ role, presetReadOnly: false })}>
                            <Pencil className="h-4 w-4 text-slate-500" />
                          </Button>
                          <Button variant="ghost" size="icon" disabled={role.isSystem} title={role.isSystem ? 'System roles cannot be deleted' : 'Delete role'} onClick={() => setDeleteTarget(role)}>
                            <Trash2 className={`h-4 w-4 ${role.isSystem ? 'text-slate-300' : 'text-rose-500'}`} />
                          </Button>
                          <Button variant="outline" size="xs" onClick={() => setExpandedRole(isExpanded ? null : role.id)}>
                            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            Permissions
                          </Button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-slate-200/70 dark:border-slate-800 p-4 sm:p-5 bg-slate-50/50 dark:bg-slate-900/40 space-y-4">
                          {role.isSystem && (
                            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                              System roles have built-in full permissions and cannot be modified.
                            </p>
                          )}
                          {permsLoading ? (
                            <Skeleton className="h-32 w-full" />
                          ) : (
                            Object.entries(filteredByModule).map(([module, list]) => (
                              <div key={module}>
                                <SectionTitle className="mb-2">{module}</SectionTitle>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                  {list.map((p) => {
                                    const active = hasPermission(role, p.id);
                                    return (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => !role.isSystem && togglePermission(role, p.id)}
                                        disabled={role.isSystem || updatePermsMutation.isPending}
                                        className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border text-left transition-colors ${
                                          active
                                            ? 'bg-zinc-900/[0.06] dark:bg-white/[0.09] border-zinc-400/60 dark:border-white/25 text-zinc-950 dark:text-white font-medium'
                                            : 'bg-white dark:bg-[#0D0E12] border-zinc-200/80 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:border-zinc-300'
                                        } ${role.isSystem ? 'cursor-default opacity-70' : 'cursor-pointer'}`}
                                      >
                                        {active ? <Check className="h-3.5 w-3.5 shrink-0" /> : <X className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                                        <span className="truncate">{p.name}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reference Permission Catalog */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Key className="h-4 w-4 text-emerald-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Permission Reference ({assignable.length})
              </h2>
            </div>
            <Card className="p-5 space-y-5">
              {permsLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : (
                Object.entries(filteredByModule).map(([module, list]) => (
                  <div key={module}>
                    <SectionTitle className="mb-2">{module} ({list.length})</SectionTitle>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {list.map((p) => (
                        <div key={p.id} className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl bg-white/60 dark:bg-slate-800/45 border border-slate-200/70 dark:border-slate-800">
                          <Key className="h-3 w-3 text-emerald-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-slate-800 dark:text-slate-200 font-medium truncate">{p.name}</p>
                            <p className="text-[10px] font-mono text-slate-400 truncate">{p.code}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </Card>
          </div>
        </TabsContent>

        {/* IAM SUB-ADMINS TAB */}
        <TabsContent value="users" className="space-y-4">
          <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">IAM Sub-Admin Access</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Create sub-admin portal logins (such as Read-Only Auditors, Viewers, or Co-Managers) mapped directly to an IAM Role.
                </p>
              </div>
            </div>
            <Button size="sm" onClick={() => setUserDialog({ targetUser: null })}>
              <UserPlus className="h-4 w-4" /> Create Sub-Admin
            </Button>
          </div>

          {iamError ? (
            <FormAlert
              message={
                iamError?.response?.status === 404
                  ? 'IAM Sub-Admin accounts require deploying the latest backend update (/api/v1/tenant/users).'
                  : errorMessage(iamError)
              }
            />
          ) : iamLoading ? (
            <TableSkeleton rows={4} cols={6} />
          ) : !iamUsers?.length ? (
            <Card className="p-10 text-center text-sm text-slate-500">
              No IAM sub-admin accounts found yet. Click &quot;Create Sub-Admin&quot; to add one.
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>IAM Role</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {iamUsers.map((u) => {
                    const matchedRole = (roles || []).find((r) => sameId(r.id, u.roleId || u.role?.id));
                    const ro = isReadOnlyRole(matchedRole);
                    const isSelf = sameId(u.id, currentUserId);
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="font-medium text-slate-900 dark:text-white">
                            {u.firstName} {u.lastName}
                            {isSelf && <Badge variant="secondary" className="ml-2">You</Badge>}
                          </div>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </TableCell>
                        <TableCell className="tabular-nums text-xs">{u.phone || '-'}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant={ro ? 'success' : u.role?.isSystem ? 'warning' : 'default'}>
                              {u.role?.name || '-'}
                            </Badge>
                            {ro && <Badge variant="outline">Read-Only</Badge>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={!!u.isActive}
                            disabled={isSelf || toggleUserMutation.isPending}
                            onCheckedChange={(checked) => toggleUserMutation.mutate({ id: u.id, isActive: checked })}
                          />
                        </TableCell>
                        <TableCell className="text-xs tabular-nums text-slate-500">
                          {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button variant="ghost" size="icon" aria-label="Edit user" onClick={() => setUserDialog({ targetUser: u })}>
                              <Pencil className="h-4 w-4 text-slate-500" />
                            </Button>
                            {!isSelf && (
                              <Button variant="ghost" size="icon" aria-label="Delete user" onClick={() => setDeleteUserTarget(u)}>
                                <Trash2 className="h-4 w-4 text-rose-500" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <RoleFormDialog
        open={!!roleDialog}
        onOpenChange={(o) => !o && setRoleDialog(null)}
        role={roleDialog?.role || null}
        presetReadOnly={!!roleDialog?.presetReadOnly}
        assignable={assignable}
        permsByModule={permsByModule}
      />

      <SubAdminFormDialog
        open={!!userDialog}
        onOpenChange={(o) => !o && setUserDialog(null)}
        targetUser={userDialog?.targetUser || null}
        roles={roles || []}
        onNeedReadOnlyRole={() => setRoleDialog({ role: null, presetReadOnly: true })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete role?"
        description={`Delete "${deleteTarget?.name}"? Roles assigned to existing users or staff cannot be removed until reassigned.`}
        confirmText="Delete Role"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />

      <ConfirmDialog
        open={!!deleteUserTarget}
        onOpenChange={(o) => !o && setDeleteUserTarget(null)}
        title="Remove sub-admin user?"
        description={`Revoke portal access for ${deleteUserTarget?.firstName} ${deleteUserTarget?.lastName} (${deleteUserTarget?.email})?`}
        confirmText="Remove User"
        loading={deleteUserMutation.isPending}
        onConfirm={() => deleteUserTarget && deleteUserMutation.mutate(deleteUserTarget.id)}
      />
    </div>
  );
}
