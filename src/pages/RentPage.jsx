import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  RefreshCw, Check, X, Clock, ExternalLink, Plus, Pencil, IndianRupee,
  AlertCircle, Users, Loader2, CreditCard,
} from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatCardSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatCurrency, formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { usePermission } from '@/hooks/useFeature';
import { toast } from '@/hooks/useToast';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function RentPage() {
  const queryClient = useQueryClient();
  const now = new Date();
  const canRent = usePermission('rent:manage');
  const canPayments = usePermission('payments:manage');

  const [tab, setTab] = useState('charges');
  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [chargesPage, setChargesPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [methodFilter, setMethodFilter] = useState('');

  // Generate rent modal
  const [genOpen, setGenOpen] = useState(false);
  const [genForm, setGenForm] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    buildingId: '',
  });

  // Record payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    residentId: '',
    rentChargeId: '',
    amount: '',
    method: 'UPI',
    transactionId: '',
    notes: '',
  });
  const [payError, setPayError] = useState('');

  // Edit charge modal
  const [editCharge, setEditCharge] = useState(null);
  const [chargeForm, setChargeForm] = useState({});

  // Reject proof & preview modal
  const [rejectDialog, setRejectDialog] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [proofPreview, setProofPreview] = useState(null);

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const { data: residents } = useQuery({
    queryKey: ['residents-list'],
    queryFn: async () => (await api.get('/tenant/residents', { params: { limit: 200, status: 'ACTIVE' } })).data.data,
    enabled: payOpen,
  });

  const { data: residentCharges } = useQuery({
    queryKey: ['resident-charges-for-pay', payForm.residentId],
    queryFn: async () =>
      (await api.get('/tenant/rent/charges', { params: { residentId: payForm.residentId, limit: 20 } })).data.data,
    enabled: payOpen && !!payForm.residentId,
  });

  const { data: charges, isLoading: chargesLoading } = useQuery({
    queryKey: ['rent-charges', chargesPage, statusFilter, monthFilter],
    queryFn: async () =>
      (await api.get('/tenant/rent/charges', {
        params: {
          page: chargesPage,
          limit: 20,
          ...(statusFilter && { status: statusFilter }),
          ...(monthFilter && { month: Number(monthFilter) }),
        },
      })).data,
  });

  const { data: paymentsData, isLoading: paymentsLoading } = useQuery({
    queryKey: ['rent-payments', paymentsPage, methodFilter],
    queryFn: async () =>
      (await api.get('/tenant/payments', {
        params: { page: paymentsPage, limit: 20, ...(methodFilter && { method: methodFilter }) },
      })).data,
    enabled: canPayments && tab === 'payments',
  });

  const { data: outstanding, isLoading: outLoading } = useQuery({
    queryKey: ['rent-outstanding'],
    queryFn: async () => (await api.get('/tenant/rent/outstanding')).data.data,
  });

  const { data: pendingProofs } = useQuery({
    queryKey: ['pending-payment-proofs'],
    queryFn: async () => (await api.get('/tenant/payments/pending-proofs')).data.data,
    enabled: canPayments,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['rent-charges'] });
    queryClient.invalidateQueries({ queryKey: ['rent-payments'] });
    queryClient.invalidateQueries({ queryKey: ['rent-outstanding'] });
    queryClient.invalidateQueries({ queryKey: ['pending-payment-proofs'] });
    queryClient.invalidateQueries({ queryKey: ['tenant-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
  };

  const generateMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/rent/generate', payload),
    onSuccess: (res) => {
      invalidateAll();
      setGenOpen(false);
      const result = res.data?.data;
      toast.success(
        `Generated ${result?.generated ?? 0} rent charge(s)`,
        result?.skipped ? `${result.skipped} resident(s) already had charges for this cycle.` : undefined
      );
    },
    onError: (err) => toast.error('Generation failed', errorMessage(err)),
  });

  const recordPaymentMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/payments', payload),
    onSuccess: (_res, variables) => {
      invalidateAll();
      setPayOpen(false);
      setPayForm({ residentId: '', rentChargeId: '', amount: '', method: 'UPI', transactionId: '', notes: '' });
      setPayError('');
      if (variables?.method === 'CASH') {
        toast.success(
          'Cash payment collected & alert sent',
          `Receipt of ${formatCurrency(variables.amount)} recorded and notifications pushed.`
        );
      } else {
        toast.success('Payment recorded & notification sent');
      }
    },
    onError: (err) => setPayError(errorMessage(err)),
  });

  const updateChargeMutation = useMutation({
    mutationFn: ({ id, ...payload }) => api.put(`/tenant/rent/charges/${id}`, payload),
    onSuccess: () => {
      invalidateAll();
      setEditCharge(null);
      toast.success('Rent charge updated');
    },
    onError: (err) => toast.error('Update failed', errorMessage(err)),
  });

  const confirmMutation = useMutation({
    mutationFn: (paymentId) => api.post(`/tenant/payments/${paymentId}/confirm`),
    onSuccess: () => {
      invalidateAll();
      toast.success('Payment confirmed & receipt generated');
    },
    onError: (err) => toast.error('Failed to confirm payment', errorMessage(err)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ paymentId, reason }) => api.post(`/tenant/payments/${paymentId}/reject`, { reason }),
    onSuccess: () => {
      invalidateAll();
      setRejectDialog(null);
      setRejectReason('');
      toast.success('Payment rejected and resident notified');
    },
    onError: (err) => toast.error('Rejection failed', errorMessage(err)),
  });

  const openEditCharge = (c) => {
    setEditCharge(c);
    setChargeForm({
      rentAmount: String(Number(c.rentAmount || 0)),
      electricity: String(Number(c.electricity || 0)),
      water: String(Number(c.water || 0)),
      wifi: String(Number(c.wifi || 0)),
      laundry: String(Number(c.laundry || 0)),
      food: String(Number(c.food || 0)),
      parking: String(Number(c.parking || 0)),
      maintenance: String(Number(c.maintenance || 0)),
      lateFee: String(Number(c.lateFee || 0)),
      discount: String(Number(c.discount || 0)),
    });
  };

  const handleRecordPayment = (e) => {
    e.preventDefault();
    setPayError('');
    if (!payForm.residentId) return setPayError('Please select a resident');
    const amountNum = Number(payForm.amount);
    if (!amountNum || amountNum <= 0) return setPayError('Enter a valid amount greater than 0');
    recordPaymentMutation.mutate({
      residentId: payForm.residentId,
      ...(payForm.rentChargeId && { rentChargeId: payForm.rentChargeId }),
      amount: amountNum,
      method: payForm.method,
      ...(payForm.transactionId.trim() && { transactionId: payForm.transactionId.trim() }),
      ...(payForm.notes.trim() && { notes: payForm.notes.trim() }),
    });
  };

  const items = charges?.data || [];
  const chargePagination = charges?.pagination;
  const paymentItems = paymentsData?.data || [];
  const paymentPagination = paymentsData?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rent & Payments"
        description="Generate monthly cycles, confirm resident proofs, and log payments"
        actions={
          <>
            {canPayments && (
              <Button variant="outline" onClick={() => { setPayError(''); setPayOpen(true); }}>
                <Plus className="h-4 w-4" /> Record Payment
              </Button>
            )}
            {canRent && (
              <Button onClick={() => setGenOpen(true)}>
                <RefreshCw className="h-4 w-4" /> Generate Rent
              </Button>
            )}
          </>
        }
      />

      {outLoading ? (
        <StatCardSkeleton count={3} className="lg:grid-cols-3" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            title="Total Outstanding"
            value={formatCurrency(outstanding?.totalOutstanding)}
            subtitle="All pending charges"
            icon={IndianRupee}
            tone="amber"
          />
          <StatCard
            title="Overdue Balance"
            value={formatCurrency(outstanding?.overdueAmount)}
            subtitle="Past due date"
            icon={AlertCircle}
            tone="rose"
          />
          <StatCard
            title="Residents With Due"
            value={outstanding?.residentsWithDue ?? 0}
            subtitle="Accounts with dues"
            icon={Users}
            tone="blue"
          />
        </div>
      )}

      {/* Pending Payment Proofs Banner Section */}
      {canPayments && pendingProofs && pendingProofs.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Pending Payment Proofs ({pendingProofs.length})
            </h2>
          </div>
          <Card className="overflow-hidden border-l-4 border-l-amber-500">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Resident</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Cycle</TableHead>
                  <TableHead>Proof</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingProofs.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium text-slate-900 dark:text-white">
                      {p.resident?.firstName} {p.resident?.lastName}
                      <p className="text-xs text-slate-400 font-normal">{p.resident?.phone}</p>
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">{formatCurrency(p.amount)}</TableCell>
                    <TableCell><Badge variant="default">{p.method}</Badge></TableCell>
                    <TableCell className="text-xs font-mono">{p.transactionId || '-'}</TableCell>
                    <TableCell className="tabular-nums">{p.rentCharge ? `${MONTHS[(p.rentCharge.month || 1) - 1]?.slice(0, 3)} ${p.rentCharge.year}` : '-'}</TableCell>
                    <TableCell>
                      {p.paymentProofUrl ? (
                        <button
                          type="button"
                          onClick={() => setProofPreview(p.paymentProofUrl)}
                          className="text-primary text-xs font-medium hover:underline inline-flex items-center gap-1"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> View Proof
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">No image</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
                          onClick={() => confirmMutation.mutate(p.id)}
                          disabled={confirmMutation.isPending}
                        >
                          <Check className="h-4 w-4" /> Confirm
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                          onClick={() => { setRejectDialog(p.id); setRejectReason(''); }}
                        >
                          <X className="h-4 w-4" /> Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* Rent Charges & Payment History Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="charges">Rent Charges</TabsTrigger>
          {canPayments && <TabsTrigger value="payments">Payment History</TabsTrigger>}
        </TabsList>

        <TabsContent value="charges" className="space-y-4">
          <DataToolbar
            filters={
              <>
                <NativeSelect
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setChargesPage(1); }}
                  className="w-40"
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="PAID">Paid</option>
                  <option value="OVERDUE">Overdue</option>
                </NativeSelect>
                <NativeSelect
                  value={monthFilter}
                  onChange={(e) => { setMonthFilter(e.target.value); setChargesPage(1); }}
                  className="w-40"
                >
                  <option value="">All Months</option>
                  {MONTHS.map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </NativeSelect>
              </>
            }
          />

          {chargesLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No rent charges found"
              description="Generate a monthly rent cycle to create charges for active residents."
              action={<Button onClick={() => setGenOpen(true)}><RefreshCw className="h-4 w-4" /> Generate Rent</Button>}
            />
          ) : (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Resident</TableHead>
                    <TableHead>Cycle</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium text-slate-900 dark:text-white">
                        {c.resident?.firstName} {c.resident?.lastName}
                        {c.resident?.phone && <p className="text-xs text-slate-400 font-normal">{c.resident.phone}</p>}
                      </TableCell>
                      <TableCell className="tabular-nums">{MONTHS[(c.month || 1) - 1]?.slice(0, 3)} {c.year}</TableCell>
                      <TableCell className="font-semibold tabular-nums">{formatCurrency(c.totalAmount)}</TableCell>
                      <TableCell className="tabular-nums text-emerald-600 dark:text-emerald-400">{formatCurrency(c.paidAmount)}</TableCell>
                      <TableCell className="tabular-nums">{formatDate(c.dueDate)}</TableCell>
                      <TableCell><StatusBadge status={c.status} /></TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="xs" onClick={() => openEditCharge(c)}>
                            <Pencil className="h-3.5 w-3.5" /> Adjust
                          </Button>
                          {canPayments && c.status !== 'PAID' && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => {
                                setPayError('');
                                setPayForm({
                                  residentId: c.residentId || c.resident?.id || '',
                                  rentChargeId: c.id,
                                  amount: String(Math.max(0, Number(c.totalAmount) - Number(c.paidAmount))),
                                  method: 'UPI',
                                  transactionId: '',
                                  notes: '',
                                });
                                setPayOpen(true);
                              }}
                            >
                              Collect
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination pagination={chargePagination} onPage={setChargesPage} />
            </Card>
          )}
        </TabsContent>

        {canPayments && (
          <TabsContent value="payments" className="space-y-4">
            <DataToolbar
              filters={
                <NativeSelect value={methodFilter} onChange={(e) => { setMethodFilter(e.target.value); setPaymentsPage(1); }} className="w-44">
                  <option value="">All Payment Methods</option>
                  {['UPI', 'CASH', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'ONLINE'].map((m) => (
                    <option key={m} value={m}>{m.replace(/_/g, ' ')}</option>
                  ))}
                </NativeSelect>
              }
            />

            {paymentsLoading ? (
              <TableSkeleton rows={6} cols={6} />
            ) : paymentItems.length === 0 ? (
              <EmptyState icon={IndianRupee} title="No payments recorded" description="Recorded and confirmed resident payments appear here." />
            ) : (
              <Card className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt</TableHead>
                      <TableHead>Resident</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Transaction ID</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paymentItems.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs font-medium">{p.receiptNumber || '-'}</TableCell>
                        <TableCell className="font-medium text-slate-900 dark:text-white">
                          {p.resident?.firstName} {p.resident?.lastName}
                        </TableCell>
                        <TableCell className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatCurrency(p.amount)}
                        </TableCell>
                        <TableCell><Badge variant="secondary">{p.method?.replace(/_/g, ' ')}</Badge></TableCell>
                        <TableCell className="font-mono text-xs text-slate-500">{p.transactionId || '-'}</TableCell>
                        <TableCell className="tabular-nums">{formatDate(p.paidAt || p.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination pagination={paymentPagination} onPage={setPaymentsPage} />
              </Card>
            )}
          </TabsContent>
        )}
      </Tabs>

      {/* Generate Rent Modal */}
      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Monthly Rent</DialogTitle>
            <DialogDescription>Create rent charges for active residents who have not yet been billed for the selected cycle.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Month</Label>
                <NativeSelect value={genForm.month} onChange={(e) => setGenForm({ ...genForm, month: Number(e.target.value) })}>
                  {MONTHS.map((m, idx) => <option key={m} value={idx + 1}>{m}</option>)}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Year</Label>
                <NativeSelect value={genForm.year} onChange={(e) => setGenForm({ ...genForm, year: Number(e.target.value) })}>
                  {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Building (Optional)</Label>
              <NativeSelect value={genForm.buildingId} onChange={(e) => setGenForm({ ...genForm, buildingId: e.target.value })}>
                <option value="">All Buildings</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenOpen(false)}>Cancel</Button>
            <Button
              onClick={() => generateMutation.mutate({ month: genForm.month, year: genForm.year, ...(genForm.buildingId && { buildingId: genForm.buildingId }) })}
              disabled={generateMutation.isPending}
            >
              {generateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Generate Charges
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Manual Payment Modal */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>Log a cash, UPI, or bank transfer payment received from a resident.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Resident *</Label>
              <NativeSelect
                value={payForm.residentId}
                onChange={(e) => setPayForm({ ...payForm, residentId: e.target.value, rentChargeId: '' })}
                required
              >
                <option value="">Select resident...</option>
                {(residents || []).map((r) => (
                  <option key={r.id} value={r.id}>{r.firstName} {r.lastName} ({r.phone})</option>
                ))}
              </NativeSelect>
            </div>

            {payForm.residentId && residentCharges && residentCharges.length > 0 && (
              <div className="space-y-1.5">
                <Label>Apply to Rent Charge (Optional)</Label>
                <NativeSelect
                  value={payForm.rentChargeId}
                  onChange={(e) => {
                    const ch = residentCharges.find((c) => c.id === e.target.value);
                    setPayForm({
                      ...payForm,
                      rentChargeId: e.target.value,
                      ...(ch && { amount: String(Math.max(0, Number(ch.totalAmount) - Number(ch.paidAmount))) }),
                    });
                  }}
                >
                  <option value="">General advance / unlinked</option>
                  {residentCharges.filter((c) => c.status !== 'PAID').map((c) => (
                    <option key={c.id} value={c.id}>
                      {MONTHS[(c.month || 1) - 1]?.slice(0, 3)} {c.year} — Balance {formatCurrency(Number(c.totalAmount) - Number(c.paidAmount))}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount (₹) *</Label>
                <Input type="number" min="1" step="any" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Method *</Label>
                <NativeSelect value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
                  {['UPI', 'CASH', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'ONLINE'].map((m) => (
                    <option key={m} value={m}>{m.replace(/_/g, ' ')}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Transaction ID / Ref</Label>
              <Input value={payForm.transactionId} onChange={(e) => setPayForm({ ...payForm, transactionId: e.target.value })} placeholder="UTR / Receipt reference" />
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} placeholder="Optional note..." />
            </div>

            {payForm.method === 'CASH' && (
              <div className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-600 dark:text-zinc-300">
                Cash payment notifications are automatically dispatched to both Resident and Admin Notification Center.
              </div>
            )}

            {payError && <FormAlert message={payError} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={recordPaymentMutation.isPending}>
                {recordPaymentMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Rent Charge Adjustments */}
      <Dialog open={!!editCharge} onOpenChange={(o) => !o && setEditCharge(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Adjust Charge Breakdown</DialogTitle>
            <DialogDescription>
              {editCharge?.resident?.firstName} {editCharge?.resident?.lastName} — {MONTHS[(editCharge?.month || 1) - 1]} {editCharge?.year}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ['rentAmount', 'Base Rent'],
              ['electricity', 'Electricity'],
              ['water', 'Water'],
              ['wifi', 'Wi-Fi'],
              ['laundry', 'Laundry'],
              ['food', 'Food'],
              ['parking', 'Parking'],
              ['maintenance', 'Maintenance'],
              ['lateFee', 'Late Fee'],
              ['discount', 'Discount (-)'],
            ].map(([key, label]) => (
              <div key={key} className="space-y-1">
                <Label className="text-xs">{label}</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={chargeForm[key] ?? '0'}
                  onChange={(e) => setChargeForm({ ...chargeForm, [key]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCharge(null)}>Cancel</Button>
            <Button
              disabled={updateChargeMutation.isPending}
              onClick={() => {
                const payload = { id: editCharge.id };
                Object.entries(chargeForm).forEach(([k, v]) => { payload[k] = Number(v) || 0; });
                updateChargeMutation.mutate(payload);
              }}
            >
              {updateChargeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Recalculate & Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Proof Dialog */}
      <Dialog open={!!rejectDialog} onOpenChange={(o) => !o && setRejectDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Payment Proof</DialogTitle>
            <DialogDescription>Let the resident know why this proof cannot be accepted.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Reason for rejection *</Label>
            <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Invalid UTR, unclear screenshot, amount mismatch..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => rejectMutation.mutate({ paymentId: rejectDialog, reason: rejectReason.trim() })}
              disabled={!rejectReason.trim() || rejectMutation.isPending}
            >
              {rejectMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Reject & Notify Resident
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Proof Image Lightbox */}
      <Dialog open={!!proofPreview} onOpenChange={(o) => !o && setProofPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Payment Proof</DialogTitle></DialogHeader>
          {proofPreview && (
            <div className="space-y-3">
              <img src={proofPreview} alt="Payment proof" className="w-full max-h-[65vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950" />
              <div className="flex justify-end">
                <Button variant="outline" size="sm" asChild>
                  <a href={proofPreview} target="_blank" rel="noreferrer">
                    Open Original <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
