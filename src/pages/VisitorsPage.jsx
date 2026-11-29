import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, LogIn, LogOut, ShieldCheck, UserCheck, Loader2 } from 'lucide-react';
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
import { TableSkeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailField, SectionTitle } from '@/components/inventory/common';
import { formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

export default function VisitorsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [page, setPage] = useState(1);

  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [otpVisitor, setOtpVisitor] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');

  const [form, setForm] = useState({ buildingId: '', name: '', phone: '', purpose: '', hostName: '', vehicleNumber: '' });
  const queryClient = useQueryClient();

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['visitors', search, statusFilter, buildingFilter, page],
    queryFn: async () =>
      (await api.get('/tenant/visitors', {
        params: {
          page,
          limit: 20,
          ...(search && { search }),
          ...(statusFilter && { status: statusFilter }),
          ...(buildingFilter && { buildingId: buildingFilter }),
        },
      })).data,
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['visitor-detail', selectedId],
    queryFn: async () => (await api.get(`/tenant/visitors/${selectedId}`)).data.data,
    enabled: !!selectedId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['visitors'] });
    queryClient.invalidateQueries({ queryKey: ['visitor-detail', selectedId] });
  };

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/visitors', payload),
    onSuccess: (res) => {
      invalidate();
      setOpen(false);
      setForm({ buildingId: '', name: '', phone: '', purpose: '', hostName: '', vehicleNumber: '' });
      const created = res.data?.data;
      toast.success('Visitor registered', created?.otp ? `One-time verification code: ${created.otp}` : undefined);
    },
    onError: (e) => toast.error('Registration failed', errorMessage(e)),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action, body }) => api.post(`/tenant/visitors/${id}/${action}`, body),
    onSuccess: (_, vars) => {
      invalidate();
      if (vars.action === 'verify-otp') {
        setOtpVisitor(null);
        setOtpCode('');
        setOtpError('');
        toast.success('Visitor OTP verified');
      } else if (vars.action === 'check-in') {
        toast.success('Visitor checked in');
      } else if (vars.action === 'check-out') {
        toast.success('Visitor checked out');
      }
    },
    onError: (e, vars) => {
      const msg = errorMessage(e);
      if (vars.action === 'verify-otp') setOtpError(msg);
      else toast.error('Action failed', msg);
    },
  });

  const visitors = data?.data || [];

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    if (!form.buildingId || !/^\d{10}$/.test(form.phone)) return;
    createMutation.mutate({
      buildingId: form.buildingId,
      name: form.name.trim(),
      phone: form.phone.trim(),
      purpose: form.purpose.trim(),
      ...(form.hostName.trim() && { hostName: form.hostName.trim() }),
      ...(form.vehicleNumber.trim() && { vehicleNumber: form.vehicleNumber.trim() }),
    });
  };

  const handleOtpSubmit = (e) => {
    e.preventDefault();
    setOtpError('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError('Enter the 6-digit numeric OTP');
      return;
    }
    actionMutation.mutate({ id: otpVisitor.id, action: 'verify-otp', body: { otp: otpCode.trim() } });
  };

  return (
    <div>
      <PageHeader
        title="Visitors"
        description="Register front-desk visitors, verify OTP entry codes, and track check-outs"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Register Visitor
          </Button>
        }
      />

      <DataToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search visitor name or phone..."
        filters={
          <>
            <NativeSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-40">
              <option value="">All Statuses</option>
              <option value="OTP_SENT">OTP Sent</option>
              <option value="VERIFIED">Verified</option>
              <option value="CHECKED_IN">Checked In</option>
              <option value="CHECKED_OUT">Checked Out</option>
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
      ) : visitors.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No visitors logged"
          description="Register walk-in guests to issue an entry OTP and track stay duration."
          action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Register Visitor</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Visitor</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Host</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visitors.map((v) => (
                <TableRow key={v.id} className="cursor-pointer" onClick={() => { setSelectedId(v.id); setDetailOpen(true); }}>
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    {v.name}
                    {v.building?.name && <p className="text-xs text-slate-400 font-normal">{v.building.name}</p>}
                  </TableCell>
                  <TableCell className="tabular-nums">{v.phone}</TableCell>
                  <TableCell>{v.purpose}</TableCell>
                  <TableCell>{v.hostName || '-'}</TableCell>
                  <TableCell><StatusBadge status={v.status} /></TableCell>
                  <TableCell className="tabular-nums">{formatDate(v.checkInAt)}</TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex gap-1">
                      {v.status === 'OTP_SENT' && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => { setOtpVisitor(v); setOtpCode(''); setOtpError(''); }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Verify OTP
                        </Button>
                      )}
                      {['VERIFIED', 'REGISTERED'].includes(v.status) && (
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={actionMutation.isPending}
                          onClick={() => actionMutation.mutate({ id: v.id, action: 'check-in' })}
                        >
                          <LogIn className="h-3.5 w-3.5 text-emerald-600" /> Check In
                        </Button>
                      )}
                      {v.status === 'CHECKED_IN' && (
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={actionMutation.isPending}
                          onClick={() => actionMutation.mutate({ id: v.id, action: 'check-out' })}
                        >
                          <LogOut className="h-3.5 w-3.5 text-amber-600" /> Check Out
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </Card>
      )}

      {/* Register Visitor Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Register Visitor</DialogTitle></DialogHeader>
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Building *</Label>
              <NativeSelect value={form.buildingId} onChange={(e) => setForm({ ...form, buildingId: e.target.value })} required>
                <option value="">Select building...</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Visitor Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Phone (10 digits) *</Label><PhoneInput value={form.phone} onValueChange={(phone) => setForm({ ...form, phone })} required /></div>
            </div>
            <div className="space-y-1.5"><Label>Purpose *</Label><Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} required placeholder="Visiting resident, delivery, maintenance..." /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Host / Resident Name</Label><Input value={form.hostName} onChange={(e) => setForm({ ...form, hostName: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Vehicle Number</Label><Input value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} placeholder="Optional" /></div>
            </div>
            {createMutation.error && <FormAlert error={createMutation.error} />}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Register Visitor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Verify OTP Modal (replaces browser prompt) */}
      <Dialog open={!!otpVisitor} onOpenChange={(o) => !o && setOtpVisitor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Verify Visitor OTP</DialogTitle>
            <DialogDescription>
              Enter the 6-digit verification code for <strong>{otpVisitor?.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>6-Digit OTP *</Label>
              <Input
                inputMode="numeric"
                maxLength={6}
                className="font-mono text-center text-lg tracking-[0.4em]"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                autoFocus
                required
              />
            </div>
            {otpError && <FormAlert message={otpError} />}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOtpVisitor(null)}>Cancel</Button>
              <Button type="submit" disabled={otpCode.length !== 6 || actionMutation.isPending}>
                {actionMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify Code
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Visitor Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={(v) => { setDetailOpen(v); if (!v) setSelectedId(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Visitor Details</DialogTitle></DialogHeader>
          {detailLoading ? (
            <div className="py-8 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : detailData ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-4">
                <DetailField label="Name" value={detailData.name} />
                <DetailField label="Phone" value={detailData.phone} />
                <DetailField label="Purpose" value={detailData.purpose} />
                <DetailField label="Host Name" value={detailData.hostName} />
                <DetailField label="Building" value={detailData.building?.name} />
                <DetailField label="Status" value={<StatusBadge status={detailData.status} />} />
                {detailData.vehicleNumber && <DetailField label="Vehicle" value={detailData.vehicleNumber} />}
                {detailData.otp && <DetailField label="Entry OTP" value={<span className="font-mono font-semibold">{detailData.otp}</span>} />}
              </div>
              <div>
                <SectionTitle className="mb-2">Timeline</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <DetailField label="Check-in Time" value={detailData.checkInAt ? new Date(detailData.checkInAt).toLocaleString('en-IN') : '-'} />
                  <DetailField label="Check-out Time" value={detailData.checkOutAt ? new Date(detailData.checkOutAt).toLocaleString('en-IN') : '-'} />
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
