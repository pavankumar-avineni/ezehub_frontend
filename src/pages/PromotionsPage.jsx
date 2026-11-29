import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Trash2, Upload, Megaphone, Pencil, MoreVertical, Phone, MapPin, Gift, Loader2, X,
} from 'lucide-react';
import { useFeature, usePermission } from '@/hooks/useFeature';
import { FEATURE } from '@/lib/features';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { PhoneInput } from '@/components/shared/PhoneInput';
import { FormAlert } from '@/components/shared/FormAlert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

const CATEGORIES = ['FOOD', 'LAUNDRY', 'GYM', 'HOTEL', 'TRANSPORT', 'PG', 'CLOUD_KITCHEN', 'OTHER'];

const EMPTY = {
  businessName: '', category: 'FOOD', description: '', contactPhone: '',
  offerText: '', address: '', startDate: '', endDate: '', isActive: true,
};

export default function PromotionsPage() {
  const hasDocuments = useFeature(FEATURE.DOCUMENTS);
  const canDocs = usePermission('documents:manage');

  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const fileRef = useRef(null);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['promotions', page, categoryFilter],
    queryFn: async () =>
      (await api.get('/tenant/promotions', {
        params: { page, limit: 18, ...(categoryFilter && { category: categoryFilter }) },
      })).data,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['promotions'] });

  const createMutation = useMutation({
    mutationFn: (body) => api.post('/tenant/promotions', body),
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      setForm(EMPTY);
      setPhotos([]);
      toast.success('Promotion added');
    },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }) => api.put(`/tenant/promotions/${id}`, body),
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      setEditId(null);
      setForm(EMPTY);
      setPhotos([]);
      toast.success('Promotion updated');
    },
    onError: (e) => setFormError(errorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/promotions/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success('Promotion removed');
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY);
    setPhotos([]);
    setFormError('');
    setDialogOpen(true);
  };

  const openEdit = (p) => {
    setEditId(p.id);
    setForm({
      businessName: p.businessName || '',
      category: p.category || 'FOOD',
      description: p.description || '',
      contactPhone: p.contactPhone || '',
      offerText: p.offerText || '',
      address: p.address || '',
      startDate: p.startDate ? String(p.startDate).slice(0, 10) : '',
      endDate: p.endDate ? String(p.endDate).slice(0, 10) : '',
      isActive: Boolean(p.isActive),
    });
    setPhotos(p.photos || []);
    setFormError('');
    setDialogOpen(true);
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - photos.length);
    if (!files.length) return;
    setUploading(true);
    let failed = 0;
    for (const file of files) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('entityType', 'OTHER');
      try {
        const res = await api.post('/tenant/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        const url = res.data?.data?.url || res.data?.data?.fileUrl;
        if (url) setPhotos((prev) => [...prev, url]);
      } catch {
        failed += 1;
      }
    }
    if (failed > 0) toast.error(`${failed} image(s) failed to upload`);
    setUploading(false);
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.businessName.trim()) return setFormError('Business name is required');
    if (!form.startDate) return setFormError('Start date is required');
    const payload = {
      businessName: form.businessName.trim(),
      category: form.category,
      description: form.description.trim() || undefined,
      contactPhone: form.contactPhone.trim() || undefined,
      offerText: form.offerText.trim() || undefined,
      address: form.address.trim() || undefined,
      startDate: form.startDate,
      endDate: form.endDate || null,
      isActive: form.isActive,
      photos,
    };
    if (editId) updateMutation.mutate({ id: editId, ...payload });
    else createMutation.mutate(payload);
  };

  const items = data?.data || [];
  const activeMutation = editId ? updateMutation : createMutation;

  return (
    <div>
      <PageHeader
        title="Promotions & Partner Deals"
        description="Showcase curated local food, laundry, and gym offers in the resident mobile app"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Promotion
          </Button>
        }
      />

      <DataToolbar
        filters={
          <NativeSelect value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="w-44">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </NativeSelect>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No promotions configured"
          description="Partner with nearby services to offer exclusive resident perks."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Promotion</Button>}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <Card key={p.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  {p.photos?.length > 0 && (
                    <div className="flex gap-2 mb-3">
                      {p.photos.slice(0, 3).map((url, i) => (
                        <img key={i} src={url} alt="" className="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700" />
                      ))}
                    </div>
                  )}
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-slate-900 dark:text-white truncate">{p.businessName}</h3>
                      <Badge variant="default" className="mt-1">{p.category?.replace(/_/g, ' ')}</Badge>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Actions for ${p.businessName}`}>
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(p)}>
                          <Pencil className="h-4 w-4" /> Edit Promotion
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-rose-600 focus:text-rose-600" onClick={() => setDeleteTarget(p)}>
                          <Trash2 className="h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {p.offerText && (
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 mt-3 flex items-center gap-1.5">
                      <Gift className="h-4 w-4 shrink-0" /> {p.offerText}
                    </p>
                  )}
                  {p.description && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">{p.description}</p>}
                  <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    {p.contactPhone && <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {p.contactPhone}</p>}
                    {p.address && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {p.address}</p>}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400 tabular-nums">{formatDate(p.startDate)} — {p.endDate ? formatDate(p.endDate) : 'Ongoing'}</span>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={Boolean(p.isActive)}
                      onCheckedChange={(checked) => updateMutation.mutate({ id: p.id, isActive: checked })}
                      aria-label={`Toggle ${p.businessName}`}
                    />
                    <StatusBadge status={p.isActive ? 'ACTIVE' : 'DISABLED'} />
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditId(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editId ? 'Edit Promotion' : 'Add Promotion'}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Partner Business Name *</Label>
              <Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required placeholder="Cloud Kitchen Express" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <NativeSelect value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Contact Phone</Label>
                <PhoneInput value={form.contactPhone} onValueChange={(contactPhone) => setForm({ ...form, contactPhone })} />
              </div>
            </div>
            <div className="space-y-1.5"><Label>Headline Offer</Label><Input value={form.offerText} onChange={(e) => setForm({ ...form, offerText: e.target.value })} placeholder="20% off first month tiffin plan" /></div>
            <div className="space-y-1.5"><Label>Description</Label><Textarea className="min-h-[64px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Details visible to residents..." /></div>
            <div className="space-y-1.5"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="123 Main Street" /></div>

            {hasDocuments && canDocs && (
              <div className="space-y-1.5">
                <Label>Photos (up to 3)</Label>
                <div className="flex gap-2.5 flex-wrap">
                  {photos.map((url, i) => (
                    <div key={i} className="relative">
                      <img src={url} alt="" className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700" />
                      <button
                        type="button"
                        aria-label="Remove photo"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-rose-600 text-white rounded-full flex items-center justify-center shadow-xs"
                        onClick={() => setPhotos(photos.filter((_, idx) => idx !== i))}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 3 && (
                    <button
                      type="button"
                      className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 hover:border-primary hover:text-primary transition-colors"
                      onClick={() => fileRef.current?.click()}
                    >
                      {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Upload className="h-4 w-4" /><span className="text-[10px] mt-1">Upload</span></>}
                    </button>
                  )}
                </div>
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Start Date *</Label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>End Date</Label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>

            {formError && <FormAlert message={formError} />}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={activeMutation.isPending || uploading}>
                {activeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editId ? 'Save Changes' : 'Add Promotion'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete promotion?"
        description={`Remove "${deleteTarget?.businessName}" from partner deals?`}
        confirmText="Delete Promotion"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
