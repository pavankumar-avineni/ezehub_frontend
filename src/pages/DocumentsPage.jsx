import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2, FileText, ExternalLink, Eye, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

const ENTITY_TYPES = ['RESIDENT', 'BUILDING', 'STAFF', 'AGREEMENT', 'OTHER'];

export default function DocumentsPage() {
  const [open, setOpen] = useState(false);
  const [entityFilter, setEntityFilter] = useState('');
  const [page, setPage] = useState(1);

  const [name, setName] = useState('');
  const [entityType, setEntityType] = useState('RESIDENT');
  const [residentId, setResidentId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const fileRef = useRef(null);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['documents', entityFilter, page],
    queryFn: async () =>
      (await api.get('/tenant/documents', {
        params: { page, limit: 20, ...(entityFilter && { entityType: entityFilter }) },
      })).data,
  });

  const { data: residents } = useQuery({
    queryKey: ['residents-list'],
    queryFn: async () => (await api.get('/tenant/residents', { params: { limit: 200 } })).data.data,
    enabled: open && entityType === 'RESIDENT',
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['documents'] });

  const uploadMutation = useMutation({
    mutationFn: async (formData) =>
      api.post('/tenant/documents/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
    onSuccess: () => {
      invalidate();
      setOpen(false);
      setName('');
      setResidentId('');
      if (fileRef.current) fileRef.current.value = '';
      toast.success('Document uploaded');
    },
    onError: (e) => toast.error('Upload failed', errorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tenant/documents/${id}`),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success('Document deleted');
    },
    onError: (e) => toast.error('Delete failed', errorMessage(e)),
  });

  const documents = data?.data || [];

  const handleUpload = (e) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', name.trim() || file.name);
    formData.append('entityType', entityType);
    if (entityType === 'RESIDENT' && residentId) formData.append('residentId', residentId);
    uploadMutation.mutate(formData);
  };

  return (
    <div>
      <PageHeader
        title="Documents"
        description="Centralized cloud storage for KYC IDs, agreements, and property files"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Upload className="h-4 w-4" /> Upload Document
          </Button>
        }
      />

      <DataToolbar
        filters={
          <NativeSelect value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }} className="w-44">
            <option value="">All Categories</option>
            {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </NativeSelect>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents uploaded"
          description="Upload resident KYC files, agreements, or property compliance documents."
          action={<Button onClick={() => setOpen(true)}><Upload className="h-4 w-4" /> Upload Document</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Format</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary shrink-0" />
                      <span className="truncate max-w-xs">{doc.name}</span>
                    </div>
                  </TableCell>
                  <TableCell><Badge variant="default">{doc.entityType}</Badge></TableCell>
                  <TableCell><Badge variant="secondary">{doc.type}</Badge></TableCell>
                  <TableCell className="tabular-nums">{formatDate(doc.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      {doc.url && doc.type === 'IMAGE' && (
                        <Button variant="ghost" size="icon" aria-label="Preview image" onClick={() => setPreviewDoc(doc)}>
                          <Eye className="h-4 w-4 text-slate-500" />
                        </Button>
                      )}
                      {doc.url && (
                        <Button variant="ghost" size="icon" aria-label="Open file" asChild>
                          <a href={doc.url} target="_blank" rel="noreferrer">
                            <ExternalLink className="h-4 w-4 text-primary" />
                          </a>
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" aria-label="Delete document" onClick={() => setDeleteTarget(doc)}>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Upload Document</DialogTitle></DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Document Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional — defaults to filename" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <NativeSelect value={entityType} onChange={(e) => setEntityType(e.target.value)}>
                {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </NativeSelect>
            </div>
            {entityType === 'RESIDENT' && (
              <div className="space-y-1.5">
                <Label>Link to Resident (Optional)</Label>
                <NativeSelect value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                  <option value="">General / Unlinked</option>
                  {(residents || []).map((r) => (
                    <option key={r.id} value={r.id}>{r.firstName} {r.lastName} ({r.phone})</option>
                  ))}
                </NativeSelect>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>File *</Label>
              <Input type="file" ref={fileRef} required accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" />
            </div>
            {uploadMutation.error && <FormAlert error={uploadMutation.error} />}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={uploadMutation.isPending}>
                {uploadMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Upload
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!previewDoc} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{previewDoc?.name}</DialogTitle></DialogHeader>
          {previewDoc && (
            <img src={previewDoc.url} alt={previewDoc.name} className="w-full max-h-[65vh] object-contain rounded-xl border border-slate-200 dark:border-slate-800" />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete document?"
        description={`Permanently delete "${deleteTarget?.name}"?`}
        confirmText="Delete Document"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
