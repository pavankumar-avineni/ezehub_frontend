import { Fragment, useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard, Clock, CheckCircle, BedDouble, Upload,
  ChevronDown, ChevronRight, Lock, Check, Loader2,
} from 'lucide-react';
import api, { refreshEnabledFeatures } from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { FormAlert } from '@/components/shared/FormAlert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatCardSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDate } from '@/lib/utils';
import { formatFeaturePrice, formatINR, isCoreFeature } from '@/lib/features';
import { ErrorText, SectionTitle } from '@/components/inventory/common';
import { InvoiceDetail, LineItemsTable, groupFeatures } from '@/components/billing/shared';
import { useMyFeatures } from '@/components/shared/LockedFeature';
import { useMySubscription } from '@/components/shared/TrialBanner';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';
import { toId } from '@/lib/ids';
import { usePagination } from '@/hooks/usePagination';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pagination } from '@/components/shared/Pagination';

export default function SubscriptionPage() {
  const [payDialog, setPayDialog] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [payError, setPayError] = useState('');
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useMySubscription();
  const { data: featureData } = useMyFeatures();
  const invPg = usePagination({ prefix: 'inv_', limit: 10 });
  const { rows: invoiceRows, pagination: invPagination, isLoading: invLoading, isFetching: invFetching, error: invError } = usePagedQuery(invPg, {
    key: 'my-invoices',
    url: '/subscription/my/invoices',
  });

  useEffect(() => {
    refreshEnabledFeatures();
    queryClient.invalidateQueries({ queryKey: ['my-features'] });
    queryClient.invalidateQueries({ queryKey: ['my-subscription'] });
  }, [queryClient]);

  const payMutation = useMutation({
    mutationFn: async ({ invoiceId, transactionId, file }) => {
      const formData = new FormData();
      formData.append('transactionId', transactionId);
      formData.append('paymentMethod', 'UPI');
      if (file) formData.append('proof', file);
      return api.post(`/subscription/my/pay/${invoiceId}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-subscription'] });
      queryClient.invalidateQueries({ queryKey: ['my-invoices'] });
      setPayDialog(false);
      setTransactionId('');
      setProofFile(null);
      toast.success('Payment proof submitted', 'Our billing team will review and activate your subscription.');
    },
    onError: (err) => toast.error('Submission failed', errorMessage(err)),
  });

  const sub = data?.subscription;
  const pricing = data?.pricing;
  const est = pricing?.estimatedNextInvoice;
  const invoices = data?.invoices || [];
  const pendingInvoice = invoices.find((i) => i.status === 'PENDING');

  const handleRazorpayPayment = async (invoice) => {
    setPayError('');
    try {
      if (!window.Razorpay) {
        setPayError('Online payment gateway is unavailable. Please use UPI proof upload or reload the page.');
        return;
      }
      const { data: orderData } = await api.post('/payment/subscription/create-order', { invoiceId: toId(invoice.id) });
      const order = orderData.data;
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'EzeHub',
        description: `Subscription — ${invoice.invoiceNumber}`,
        order_id: order.orderId,
        handler: async (response) => {
          try {
            await api.post('/payment/subscription/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              invoiceId: toId(invoice.id),
            });
            queryClient.invalidateQueries({ queryKey: ['my-subscription'] });
            queryClient.invalidateQueries({ queryKey: ['my-invoices'] });
            toast.success('Payment verified!', 'Your subscription has been extended.');
          } catch {
            toast.error('Verification failed', 'If money was debited, contact support with your payment reference.');
          }
        },
        prefill: { name: data?.tenant?.name || '', email: data?.tenant?.email || '' },
        theme: { color: '#2563eb' },
      });
      rzp.open();
    } catch (err) {
      setPayError(errorMessage(err) || 'Failed to initiate online checkout');
    }
  };

  const daysValue = sub?.isTrial ? sub.trialDaysLeft : sub?.daysLeft;
  const daysTitle = sub?.isTrial ? 'Trial Days Left' : 'Days Left';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription & Billing"
        description="Per-bed usage pricing plus active add-on modules"
      />
      {error && <FormAlert error={error} />}

      {isLoading ? (
        <StatCardSkeleton count={4} />
      ) : sub && pricing ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Subscription Status" value={sub.status} icon={sub.status === 'ACTIVE' ? CheckCircle : Clock} tone={sub.status === 'ACTIVE' ? 'emerald' : 'amber'} />
          <StatCard title="Rate Per Bed" value={formatINR(pricing.ratePerBed)} subtitle={pricing.isCustomRate ? 'Custom negotiated rate' : 'Per bed / month'} icon={CreditCard} tone="blue" />
          <StatCard title="Billable Beds" value={pricing.billableBeds} subtitle={`Tax ${Number(pricing.taxPercent) || 0}%`} icon={BedDouble} tone="indigo" />
          <StatCard title={daysTitle} value={daysValue ?? '-'} subtitle={sub.isTrial ? `Ends ${formatDate(sub.trialEndsAt)}` : sub.endDate ? `Until ${formatDate(sub.endDate)}` : undefined} icon={Clock} tone="slate" />
        </div>
      ) : null}

      {pricing && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <CardTitle>{formatINR(pricing.ratePerBed)} / bed / month</CardTitle>
                {pricing.isCustomRate && <Badge variant="warning">Special Rate</Badge>}
              </div>
              <CardDescription>
                Every configured bed across your live properties is counted (unlimited properties included).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SectionTitle>Beds by Property</SectionTitle>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {(pricing.bedsByBuilding || []).length === 0 && (
                  <p className="px-4 py-4 text-center text-slate-400">No beds configured yet</p>
                )}
                {(pricing.bedsByBuilding || []).map((b) => (
                  <div key={b.buildingId} className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-700 dark:text-slate-300">{b.buildingName}</span>
                    <span className="font-semibold tabular-nums">{b.beds}</span>
                  </div>
                ))}
                <div className="flex justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 font-semibold">
                  <span>Total Billable Beds</span>
                  <span className="tabular-nums">{pricing.billableBeds}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Estimated Next Invoice</CardTitle>
              <CardDescription>Live estimate based on current bed count and active modules.</CardDescription>
            </CardHeader>
            <CardContent>
              {est && <LineItemsTable lines={est.lines} amount={est.amount} tax={est.tax} taxPercent={est.taxPercent} total={est.total} />}
            </CardContent>
          </Card>
        </div>
      )}

      {pendingInvoice && (
        <Card className="border-l-4 border-l-primary">
          <CardHeader>
            <CardTitle>Action Required: Invoice {pendingInvoice.invoiceNumber}</CardTitle>
            <CardDescription>Settle your current invoice online or submit a manual UPI transfer reference.</CardDescription>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div className="rounded-xl bg-primary/5 border border-primary/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">Total Due</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{formatINR(pendingInvoice.total)}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Due Date</p>
                  <p className="font-semibold mt-0.5 tabular-nums">{formatDate(pendingInvoice.dueDate)}</p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs text-slate-500">Billing Cycle</p>
                  <p className="font-semibold mt-0.5 tabular-nums">{formatDate(pendingInvoice.billingStart)} → {formatDate(pendingInvoice.billingEnd)}</p>
                </div>
              </div>
              <Button className="w-full h-11" onClick={() => handleRazorpayPayment(pendingInvoice)}>
                <CreditCard className="h-4 w-4" /> Pay Online via Razorpay
              </Button>
              {payError && <FormAlert message={payError} />}
              <Button variant="outline" className="w-full" onClick={() => { setSelectedInvoice(pendingInvoice); setPayDialog(true); }}>
                <Upload className="h-4 w-4" /> Submit UPI Proof Manually
              </Button>
            </div>

            <div className="flex flex-col items-center justify-center">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 shadow-xs text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-3">Scan to Pay</p>
                {data?.payment?.qrUrl ? (
                  <img src={data.payment.qrUrl} alt="Payment QR" className="w-48 h-48 rounded-lg object-contain mx-auto" />
                ) : (
                  <div className="w-48 h-48 rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center mx-auto">
                    <p className="text-xs text-slate-400 px-4">QR not configured</p>
                  </div>
                )}
                {data?.payment?.upiId && (
                  <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-900 px-3 py-2">
                    <p className="text-[10px] text-slate-400 uppercase">UPI ID</p>
                    <p className="text-xs font-semibold font-mono text-primary select-all">{data.payment.upiId}</p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {featureData && (
        <Card>
          <CardHeader>
            <CardTitle>Enabled Modules & Add-ons</CardTitle>
            <CardDescription>
              {featureData.summary?.core} core included · {featureData.summary?.addOnsEnabled} add-ons active · {featureData.summary?.addOnsAvailable} available
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {groupFeatures(featureData.features).map(([group, list]) => (
              <div key={group}>
                <SectionTitle className="mb-2">{group}</SectionTitle>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {list.map((f) => {
                    const core = f.isCore || isCoreFeature(f.code);
                    const locked = !core && !f.enabled;
                    return (
                      <div
                        key={f.code}
                        className={`rounded-xl border px-3.5 py-2.5 ${locked ? 'border-slate-200/70 dark:border-slate-800 opacity-65' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900 dark:text-white">{f.name}</p>
                          {core ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><Check className="h-3.5 w-3.5" /> Included</span>
                          ) : locked ? (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" /> Locked</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><Check className="h-3.5 w-3.5" /> Enabled</span>
                          )}
                        </div>
                        {!core && (
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {formatFeaturePrice(f.effectivePrice, f.priceType)}
                            {f.isCustomPrice && ' · custom rate'}
                            {!locked && f.monthlyCost != null && ` · ${formatINR(f.monthlyCost)} / month`}
                            {locked && ' · Contact account manager to enable'}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle>Invoice History</CardTitle>
        </CardHeader>
        {invError && <div className="px-6 pb-3"><FormAlert error={invError} /></div>}
        {invLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : (
          <>
          <div className={invFetching ? 'opacity-70' : ''}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Invoice</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Paid On</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoiceRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-400">No invoices generated yet</TableCell>
                </TableRow>
              ) : (
                invoiceRows.map((inv) => {
                  const open = expanded === inv.id;
                  return (
                    <Fragment key={inv.id}>
                      <TableRow className="cursor-pointer" onClick={() => setExpanded(open ? null : inv.id)}>
                        <TableCell>{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</TableCell>
                        <TableCell className="font-semibold text-slate-900 dark:text-white">{inv.invoiceNumber}</TableCell>
                        <TableCell className="tabular-nums font-medium">{formatINR(inv.total)}</TableCell>
                        <TableCell className="text-xs tabular-nums">{formatDate(inv.billingStart)} — {formatDate(inv.billingEnd)}</TableCell>
                        <TableCell><StatusBadge status={inv.status} /></TableCell>
                        <TableCell className="tabular-nums">{formatDate(inv.paidAt)}</TableCell>
                      </TableRow>
                      {open && (
                        <TableRow>
                          <TableCell colSpan={6} className="bg-slate-50/80 dark:bg-slate-800/40">
                            <InvoiceDetail invoice={inv} />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
          </div>
          <Pagination pg={invPg} pagination={invPagination} loading={invFetching} />
          </>
        )}
      </Card>

      <Dialog open={payDialog} onOpenChange={setPayDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Submit Payment Proof</DialogTitle>
            <DialogDescription>
              Pay <strong>{formatINR(selectedInvoice?.total)}</strong> via UPI and enter your UTR number below.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Transaction ID / UTR Number *</Label>
              <Input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="Enter 12-digit UTR or UPI ref" />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Screenshot (Optional)</Label>
              <Input type="file" accept="image/*" onChange={(e) => setProofFile(e.target.files?.[0])} />
            </div>
            <ErrorText error={payMutation.error} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!transactionId.trim()) return;
                payMutation.mutate({ invoiceId: toId(selectedInvoice?.id), transactionId: transactionId.trim(), file: proofFile });
              }}
              disabled={!transactionId.trim() || payMutation.isPending}
            >
              {payMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Proof
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
