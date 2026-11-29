import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailField, SectionTitle, formatDateTime } from '@/components/inventory/common';
import { formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { useFeature, usePermission } from '@/hooks/useFeature';
import { FEATURE } from '@/lib/features';
import { toast } from '@/hooks/useToast';

export default function ComplaintsPage() {
  const hasStaff = useFeature(FEATURE.STAFF);
  const canManage = usePermission('complaints:manage');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [commentText, setCommentText] = useState('');
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['complaints', search, statusFilter, priorityFilter, buildingFilter, page],
    queryFn: async () =>
      (await api.get('/tenant/complaints', {
        params: {
          page,
          limit: 20,
          ...(search && { search }),
          ...(statusFilter && { status: statusFilter }),
          ...(priorityFilter && { priority: priorityFilter }),
          ...(buildingFilter && { buildingId: buildingFilter }),
        },
      })).data,
  });

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const { data: staffList } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/tenant/staff', { params: { limit: 100 } })).data.data,
    enabled: hasStaff && detailOpen && canManage,
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['complaint-detail', selectedId],
    queryFn: async () => (await api.get(`/tenant/complaints/${selectedId}`)).data.data,
    enabled: !!selectedId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['complaints'] });
    queryClient.invalidateQueries({ queryKey: ['complaint-detail', selectedId] });
  };

  const assignMutation = useMutation({
    mutationFn: ({ id, assignedStaffId }) => api.post(`/tenant/complaints/${id}/assign`, { assignedStaffId }),
    onSuccess: () => {
      invalidate();
      setSelectedStaffId('');
      toast.success('Staff assigned to complaint');
    },
    onError: (err) => toast.error('Assignment failed', errorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status, resolution }) => api.put(`/tenant/complaints/${id}/status`, { status, resolution }),
    onSuccess: () => {
      invalidate();
      setResolutionText('');
      toast.success('Complaint status updated');
    },
    onError: (err) => toast.error('Status update failed', errorMessage(err)),
  });

  const commentMutation = useMutation({
    mutationFn: ({ id, comment }) => api.post(`/tenant/complaints/${id}/comments`, { comment }),
    onSuccess: () => {
      invalidate();
      setCommentText('');
      toast.success('Comment posted');
    },
    onError: (err) => toast.error('Failed to add comment', errorMessage(err)),
  });

  const items = data?.data || [];

  return (
    <div>
      <PageHeader
        title="Complaints"
        description="Track, assign, and resolve resident-raised service tickets"
      />

      <DataToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search complaint title or description..."
        filters={
          <>
            <NativeSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-36">
              <option value="">All Statuses</option>
              {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'].map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </NativeSelect>
            <NativeSelect value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }} className="w-36">
              <option value="">All Priorities</option>
              {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </NativeSelect>
            {(buildings || []).length > 1 && (
              <NativeSelect value={buildingFilter} onChange={(e) => { setBuildingFilter(e.target.value); setPage(1); }} className="w-40">
                <option value="">All Buildings</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            )}
          </>
        }
      />

      {error && <FormAlert error={error} className="mb-4" />}

      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No complaints found"
          description={search || statusFilter ? 'No tickets match the current filters.' : 'Complaints submitted from the Resident mobile app will appear here.'}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Resident / Property</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer"
                  onClick={() => { setSelectedId(c.id); setDetailOpen(true); }}
                >
                  <TableCell className="font-medium text-slate-900 dark:text-white">
                    {c.title}
                    {c._count?.comments > 0 && (
                      <span className="ml-2 text-xs text-slate-400 font-normal">({c._count.comments} replies)</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500 dark:text-slate-400">
                    {c.resident ? `${c.resident.firstName} ${c.resident.lastName}` : '-'}
                    {c.building?.name && <span className="block text-slate-400">{c.building.name}</span>}
                  </TableCell>
                  <TableCell className="text-xs">{c.category}</TableCell>
                  <TableCell><StatusBadge status={c.priority} /></TableCell>
                  <TableCell><StatusBadge status={c.status} /></TableCell>
                  <TableCell className="tabular-nums">{formatDate(c.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </Card>
      )}

      {/* Complaint Detail & Comments Thread Dialog */}
      <Dialog open={detailOpen} onOpenChange={(v) => { setDetailOpen(v); if (!v) { setSelectedId(null); setCommentText(''); } }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{detailData?.title || 'Complaint Details'}</DialogTitle>
            {detailData && (
              <DialogDescription>
                {detailData.building?.name} · Reported {formatDate(detailData.createdAt)}
              </DialogDescription>
            )}
          </DialogHeader>

          {detailLoading ? (
            <div className="py-10 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading details...
            </div>
          ) : detailData ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3.5">
                <DetailField label="Category" value={detailData.category} />
                <DetailField label="Priority" value={<StatusBadge status={detailData.priority} />} />
                <DetailField label="Status" value={<StatusBadge status={detailData.status} />} />
                <DetailField label="Resident" value={detailData.resident ? `${detailData.resident.firstName} ${detailData.resident.lastName}` : null} />
                <DetailField label="Assigned Staff" value={detailData.assignedStaff ? `${detailData.assignedStaff.firstName} ${detailData.assignedStaff.lastName}` : 'Unassigned'} />
                {detailData.resolvedAt && <DetailField label="Resolved On" value={formatDate(detailData.resolvedAt)} />}
              </div>

              <div>
                <SectionTitle className="mb-1.5">Description</SectionTitle>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{detailData.description}</p>
                {detailData.resolution && (
                  <div className="mt-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                    <strong>Resolution:</strong> {detailData.resolution}
                  </div>
                )}
              </div>

              {canManage && hasStaff && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2">
                  <SectionTitle className="mb-1">Assign Staff</SectionTitle>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <NativeSelect value={selectedStaffId} onChange={(e) => setSelectedStaffId(e.target.value)} className="flex-1">
                      <option value="">Select staff member...</option>
                      {(staffList || []).map((s) => (
                        <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.role?.name || s.department})</option>
                      ))}
                    </NativeSelect>
                    <Button
                      size="sm"
                      disabled={!selectedStaffId || assignMutation.isPending}
                      onClick={() => assignMutation.mutate({ id: selectedId, assignedStaffId: selectedStaffId })}
                    >
                      {assignMutation.isPending ? 'Assigning...' : 'Assign'}
                    </Button>
                  </div>
                </div>
              )}

              {canManage && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
                  <SectionTitle className="mb-1">Status &amp; Resolution</SectionTitle>
                  {detailData.status !== 'RESOLVED' && detailData.status !== 'CLOSED' && (
                    <Input
                      placeholder="Add resolution note..."
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    {detailData.status !== 'IN_PROGRESS' && detailData.status !== 'RESOLVED' && detailData.status !== 'CLOSED' && (
                      <Button size="sm" variant="outline" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: selectedId, status: 'IN_PROGRESS' })}>
                        Mark In Progress
                      </Button>
                    )}
                    {detailData.status !== 'RESOLVED' && (
                      <Button size="sm" variant="success" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: selectedId, status: 'RESOLVED', resolution: resolutionText || 'Resolved' })}>
                        Resolve
                      </Button>
                    )}
                    {detailData.status !== 'CLOSED' && (
                      <Button size="sm" variant="secondary" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: selectedId, status: 'CLOSED' })}>
                        Close
                      </Button>
                    )}
                    {detailData.status !== 'REJECTED' && detailData.status !== 'RESOLVED' && detailData.status !== 'CLOSED' && (
                      <Button size="sm" variant="destructive" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: selectedId, status: 'REJECTED', resolution: resolutionText || 'Rejected' })}>
                        Reject
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Comments Thread */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                <SectionTitle className="mb-1">Activity &amp; Comments ({detailData.comments?.length || 0})</SectionTitle>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {(detailData.comments || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No comments yet.</p>
                  ) : (
                    detailData.comments.map((cm) => (
                      <div key={cm.id} className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 text-xs">
                        <div className="flex justify-between text-slate-400 mb-1">
                          <span className="font-semibold text-slate-600 dark:text-slate-300">{cm.userType}</span>
                          <span>{formatDateTime(cm.createdAt)}</span>
                        </div>
                        <p className="text-slate-800 dark:text-slate-200">{cm.comment}</p>
                      </div>
                    ))
                  )}
                </div>
                {canManage && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentText.trim()) return;
                      commentMutation.mutate({ id: selectedId, comment: commentText.trim() });
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write an internal update or reply..."
                      className="flex-1"
                    />
                    <Button type="submit" size="sm" disabled={!commentText.trim() || commentMutation.isPending}>
                      <Send className="h-3.5 w-3.5" /> Post
                    </Button>
                  </form>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
