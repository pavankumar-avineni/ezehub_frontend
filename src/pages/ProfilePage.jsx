import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import ChangePasswordForm from '@/components/shared/ChangePasswordForm';
import { DetailField, ErrorText, Field, SectionTitle, formatDateTime } from '@/components/inventory/common';
import { FormAlert } from '@/components/shared/FormAlert';
import { fieldErrors } from '@/lib/errors';
import { formatDate, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/hooks/useToast';

const digits = (v, n) => v.replace(/\D/g, '').slice(0, n);
const EMPTY = {
  firstName: '', lastName: '', phone: '', personalEmail: '', personalPhone: '', address: '', city: '', state: '', pincode: '',
  ecName: '', ecRelation: '', ecPhone: '',
};

const fromMe = (me) => ({
  ...EMPTY,
  firstName: me.firstName || '', lastName: me.lastName || '', phone: me.phone || '', personalEmail: me.personalEmail || '',
  personalPhone: me.personalPhone || '', address: me.address || '', city: me.city || '', state: me.state || '', pincode: me.pincode || '',
  ecName: me.emergencyContact?.name || '', ecRelation: me.emergencyContact?.relation || '', ecPhone: me.emergencyContact?.phone || '',
});

/** Only send what changed and what the API says this account may edit. */
function diff(form, me) {
  const original = fromMe(me);
  const editable = new Set(me.editableFields || []);
  const out = {};
  ['firstName', 'lastName', 'phone', 'personalEmail', 'personalPhone', 'address', 'city', 'state', 'pincode'].forEach((k) => {
    if (editable.has(k) && form[k].trim() !== original[k]) out[k] = form[k].trim();
  });
  if (editable.has('emergencyContact') && ['ecName', 'ecRelation', 'ecPhone'].some((k) => form[k].trim() !== original[k])) {
    out.emergencyContact = { name: form.ecName.trim(), relation: form.ecRelation.trim(), phone: form.ecPhone.trim() };
  }
  return out;
}

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const updateUser = useAuthStore((s) => s.updateUser);
  const fileRef = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState(false);

  const { data: me, isLoading, error } = useQuery({
    queryKey: ['me', userId],
    queryFn: async () => (await api.get('/auth/me')).data.data,
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });
  useEffect(() => { if (me) setForm(fromMe(me)); }, [me]);

  const afterChange = (res) => {
    const m = res.data.data;
    queryClient.setQueryData(['me', userId], m);
    updateUser({ firstName: m.firstName, lastName: m.lastName, avatar: m.avatar || null });
  };

  const save = useMutation({
    mutationFn: (body) => api.put('/auth/me', body),
    onSuccess: (res) => {
      afterChange(res);
      setSaved(true);
      toast.success('Profile updated');
    },
  });
  const upload = useMutation({
    mutationFn: (file) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post('/auth/me/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: (res) => {
      afterChange(res);
      toast.success('Profile photo updated');
    },
  });
  const removePhoto = useMutation({
    mutationFn: () => api.delete('/auth/me/avatar'),
    onSuccess: (res) => {
      afterChange(res);
      toast.success('Profile photo removed');
    },
  });

  const errs = fieldErrors(save.error);
  const changes = useMemo(() => (me ? diff(form, me) : {}), [form, me]);
  const dirty = Object.keys(changes).length > 0;
  const editable = new Set(me?.editableFields || []);
  const set = (k) => (e) => { setSaved(false); setForm((f) => ({ ...f, [k]: e.target.value })); };
  const isPlatform = me?.scope === 'PLATFORM';

  const submit = (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) return;
    save.mutate(changes);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-96 lg:col-span-2 rounded-xl" />
        </div>
      </div>
    );
  }
  if (error) return <FormAlert error={error} />;
  if (!me) return null;

  return (
    <div>
      <PageHeader title="My Profile" description="Manage your personal information, avatar, and password security" />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card>
            <CardContent className="pt-6 text-center space-y-4">
              {me.avatar ? (
                <img src={me.avatar} alt="Profile" className="mx-auto h-24 w-24 rounded-full object-cover ring-4 ring-primary/15" />
              ) : (
                <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-primary text-2xl font-bold text-white">
                  {getInitials(me.firstName, me.lastName)}
                </div>
              )}
              <div>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{me.firstName} {me.lastName}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">{me.email}</p>
                {me.role?.name && (
                  <span className="mt-2 inline-block rounded-md bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    {me.role.name}
                  </span>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload.mutate(f);
                  e.target.value = '';
                }}
              />
              <div className="flex justify-center gap-2">
                <Button variant="outline" size="sm" disabled={upload.isPending} onClick={() => fileRef.current?.click()}>
                  {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  {upload.isPending ? 'Uploading...' : 'Change photo'}
                </Button>
                {me.avatar && (
                  <Button variant="ghost" size="sm" disabled={removePhoto.isPending} onClick={() => removePhoto.mutate()}>
                    <Trash2 className="h-4 w-4 text-rose-500" /> Remove
                  </Button>
                )}
              </div>
              <ErrorText error={upload.error || removePhoto.error} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <SectionTitle className="mb-0">Account Metadata</SectionTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <DetailField label="Sign-in email" value={me.email} />
              {me.tenant?.name && <DetailField label="Organization" value={me.tenant.name} />}
              {isPlatform && (
                <>
                  <DetailField label="Employee code" value={me.employeeCode} />
                  <DetailField label="Designation" value={me.designation} />
                  <DetailField label="Department" value={me.department} />
                  <DetailField label="Reports to" value={me.reportsTo ? `${me.reportsTo.name} (${me.reportsTo.employeeCode})` : null} />
                  <DetailField label="Joined" value={me.joiningDate ? formatDate(me.joiningDate) : null} />
                </>
              )}
              <DetailField label="Last sign-in" value={me.lastLoginAt ? formatDateTime(me.lastLoginAt) : null} />
              {isPlatform && <DetailField label="Password last changed" value={me.passwordChangedAt ? formatDateTime(me.passwordChangedAt) : null} />}
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                Email, role and job assignments are managed by an administrator.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>Keep your profile details up to date.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="space-y-6">
                <div>
                  <SectionTitle>Basic Information</SectionTitle>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="First name *" error={errs.firstName}>
                      <Input value={form.firstName} onChange={set('firstName')} required />
                    </Field>
                    <Field label="Last name *" error={errs.lastName}>
                      <Input value={form.lastName} onChange={set('lastName')} required />
                    </Field>
                    {editable.has('phone') && (
                      <Field label="Phone (10 digits)" error={errs.phone}>
                        <Input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={form.phone}
                          onChange={(e) => { setSaved(false); setForm((f) => ({ ...f, phone: digits(e.target.value, 10) })); }}
                        />
                      </Field>
                    )}
                    {editable.has('personalEmail') && (
                      <Field label="Personal email" error={errs.personalEmail}>
                        <Input type="email" value={form.personalEmail} onChange={set('personalEmail')} />
                      </Field>
                    )}
                    {editable.has('personalPhone') && (
                      <Field label="Personal phone (10 digits)" error={errs.personalPhone}>
                        <Input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={form.personalPhone}
                          onChange={(e) => { setSaved(false); setForm((f) => ({ ...f, personalPhone: digits(e.target.value, 10) })); }}
                        />
                      </Field>
                    )}
                  </div>
                </div>

                {editable.has('address') && (
                  <div>
                    <SectionTitle>Address</SectionTitle>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Street Address" className="sm:col-span-2" error={errs.address}>
                        <Input value={form.address} onChange={set('address')} />
                      </Field>
                      <Field label="City"><Input value={form.city} onChange={set('city')} /></Field>
                      <Field label="State"><Input value={form.state} onChange={set('state')} /></Field>
                      <Field label="Pincode (6 digits)" error={errs.pincode}>
                        <Input
                          inputMode="numeric"
                          maxLength={6}
                          value={form.pincode}
                          onChange={(e) => { setSaved(false); setForm((f) => ({ ...f, pincode: digits(e.target.value, 6) })); }}
                        />
                      </Field>
                    </div>
                  </div>
                )}

                {editable.has('emergencyContact') && (
                  <div>
                    <SectionTitle>Emergency Contact</SectionTitle>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <Field label="Name"><Input value={form.ecName} onChange={set('ecName')} /></Field>
                      <Field label="Relation"><Input value={form.ecRelation} onChange={set('ecRelation')} /></Field>
                      <Field label="Phone">
                        <Input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={form.ecPhone}
                          onChange={(e) => { setSaved(false); setForm((f) => ({ ...f, ecPhone: digits(e.target.value, 10) })); }}
                        />
                      </Field>
                    </div>
                    {(errs['emergencyContact.phone'] || errs.emergencyContact) && (
                      <p className="mt-1 text-xs font-medium text-rose-600">{errs['emergencyContact.phone'] || errs.emergencyContact}</p>
                    )}
                  </div>
                )}

                <ErrorText error={save.error && !Object.keys(errs).length ? save.error : null} />
                {saved && !dirty && <FormAlert variant="success" message="Your profile changes have been saved." />}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={!dirty || save.isPending}>
                    {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {save.isPending ? 'Saving...' : 'Save changes'}
                  </Button>
                  <Button type="button" variant="outline" disabled={!dirty} onClick={() => setForm(fromMe(me))}>
                    Reset
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card id="password">
            <CardHeader>
              <CardTitle>Password & Security</CardTitle>
              <CardDescription>Update your password regularly to keep your account secure.</CardDescription>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
