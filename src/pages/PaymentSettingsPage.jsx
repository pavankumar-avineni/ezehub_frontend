import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, QrCode, Building2, Save, Upload, Loader2, CheckCircle2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { PasswordInput } from '@/components/shared/PasswordInput';
import { FormAlert } from '@/components/shared/FormAlert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/errors';
import { useFeature, useIsReadOnly, usePermission } from '@/hooks/useFeature';
import { FEATURE } from '@/lib/features';
import { toast } from '@/hooks/useToast';

export default function PaymentSettingsPage() {
  const queryClient = useQueryClient();
  const isReadOnly = useIsReadOnly();
  const hasDocuments = useFeature(FEATURE.DOCUMENTS);
  const canDocs = usePermission('documents:manage');
  const qrInputRef = useRef(null);

  const [form, setForm] = useState({
    paymentUpiId: '',
    paymentQrUrl: '',
    paymentBankName: '',
    paymentAccountNumber: '',
    paymentIfscCode: '',
    paymentAccountHolder: '',
    paymentInstructions: '',
    razorpayKeyId: '',
    razorpayKeySecret: '',
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: async () => (await api.get('/tenant/settings/payment')).data.data,
  });

  useEffect(() => {
    if (data) {
      setForm({
        paymentUpiId: data.paymentUpiId || '',
        paymentQrUrl: data.paymentQrUrl || '',
        paymentBankName: data.paymentBankName || '',
        paymentAccountNumber: data.paymentAccountNumber || '',
        paymentIfscCode: data.paymentIfscCode || '',
        paymentAccountHolder: data.paymentAccountHolder || '',
        paymentInstructions: data.paymentInstructions || '',
        razorpayKeyId: data.razorpayKeyId || '',
        razorpayKeySecret: data.razorpayKeySecret || '',
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (settings) => api.put('/tenant/settings/payment', settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-settings'] });
      toast.success('Payment settings saved', 'Residents will immediately see updated payment details in the mobile app.');
    },
    onError: (e) => toast.error('Failed to save settings', errorMessage(e)),
  });

  const qrUploadMutation = useMutation({
    mutationFn: (file) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', 'Payment UPI QR');
      fd.append('entityType', 'general');
      return api.post('/tenant/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: (res) => {
      const url = res.data?.data?.url;
      if (url) {
        setForm((prev) => ({ ...prev, paymentQrUrl: url }));
        toast.success('QR image uploaded', 'Remember to click Save Payment Settings below.');
      }
    },
    onError: (e) => toast.error('QR upload failed', errorMessage(e)),
  });

  const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-44 md:col-span-2 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Settings"
        description="Configure resident rent payment destinations shown inside the resident mobile app"
      />

      {error && <FormAlert error={error} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate(form);
        }}
        className="space-y-6"
      >
        <div className="grid gap-6 md:grid-cols-2">
          {/* UPI Section */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-3 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>UPI Details</CardTitle>
                <CardDescription>Displayed on resident rent payment screens</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>UPI ID</Label>
                <Input value={form.paymentUpiId} onChange={handleChange('paymentUpiId')} placeholder="business@okhdfcbank" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>QR Code Image URL</Label>
                  {hasDocuments && canDocs && (
                    <>
                      <input
                        ref={qrInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) qrUploadMutation.mutate(file);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => qrInputRef.current?.click()}
                        disabled={qrUploadMutation.isPending}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        {qrUploadMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                        Upload Image
                      </button>
                    </>
                  )}
                </div>
                <Input value={form.paymentQrUrl} onChange={handleChange('paymentQrUrl')} placeholder="https://..." />
                {form.paymentQrUrl && (
                  <div className="mt-2 flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-2">
                    <img src={form.paymentQrUrl} alt="QR preview" className="h-14 w-14 rounded object-contain bg-white" />
                    <span className="text-xs text-slate-500">Live QR preview</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Bank Account Section */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-3 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Bank Transfer Details</CardTitle>
                <CardDescription>For NEFT / IMPS / RTGS rent settlements</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>Account Holder Name</Label>
                <Input value={form.paymentAccountHolder} onChange={handleChange('paymentAccountHolder')} placeholder="Legal or business name" />
              </div>
              <div className="space-y-1.5">
                <Label>Bank Name</Label>
                <Input value={form.paymentBankName} onChange={handleChange('paymentBankName')} placeholder="HDFC Bank" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Account Number</Label>
                  <Input value={form.paymentAccountNumber} onChange={handleChange('paymentAccountNumber')} placeholder="1234567890" />
                </div>
                <div className="space-y-1.5">
                  <Label>IFSC Code</Label>
                  <Input value={form.paymentIfscCode} onChange={handleChange('paymentIfscCode')} placeholder="HDFC0001234" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Instructions Section */}
          <Card className="md:col-span-2">
            <CardHeader className="flex flex-row items-center gap-3 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Resident Payment Instructions</CardTitle>
                <CardDescription>Custom guidance shown to residents before submitting payment proofs</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Textarea
                value={form.paymentInstructions}
                onChange={handleChange('paymentInstructions')}
                placeholder="Pay via UPI or bank transfer before the 5th of each month and upload your UTR screenshot in the app."
              />
            </CardContent>
          </Card>

          {/* Razorpay Gateway Section */}
          <Card className="md:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>Razorpay Direct Checkout</CardTitle>
                  <CardDescription>Connect your merchant account for instant card, UPI & netbanking settlements</CardDescription>
                </div>
              </div>
              {data?.razorpayConfigured && (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Active
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Razorpay Key ID</Label>
                  <Input value={form.razorpayKeyId} onChange={handleChange('razorpayKeyId')} placeholder="rzp_live_xxxxxxxxxx" />
                  <p className="text-xs text-slate-400">Found under Razorpay Dashboard → Account & Settings → API Keys</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Razorpay Key Secret</Label>
                  <PasswordInput
                    value={form.razorpayKeySecret}
                    onChange={handleChange('razorpayKeySecret')}
                    placeholder="Enter key secret"
                  />
                  <p className="text-xs text-slate-400">Masked when saved. Leave unchanged to preserve existing secret.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {saveMutation.error && <FormAlert error={saveMutation.error} />}

        <div className="glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
          <div className="text-xs text-slate-500 space-x-4">
            {form.paymentUpiId && <span>UPI: <strong className="text-slate-800 dark:text-slate-200">{form.paymentUpiId}</strong></span>}
            {form.paymentBankName && <span>Bank: <strong className="text-slate-800 dark:text-slate-200">{form.paymentBankName}</strong></span>}
          </div>
          {isReadOnly ? (
            <Badge variant="secondary">Read-Only Access</Badge>
          ) : (
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saveMutation.isPending ? 'Saving...' : 'Save Payment Settings'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
