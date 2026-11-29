import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ErrorText, formatDateTime } from '@/components/inventory/common';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

const PAGE_SIZE = 20;

export function normalizeNotifications(payload) {
  if (Array.isArray(payload)) {
    return { notifications: payload, unreadCount: payload.filter((n) => !n.readAt).length, pagination: null };
  }
  return {
    notifications: payload?.notifications || [],
    unreadCount: payload?.unreadCount ?? 0,
    pagination: payload?.pagination || null,
  };
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications', page],
    queryFn: async () =>
      normalizeNotifications((await api.get('/tenant/notifications', { params: { page, limit: PAGE_SIZE } })).data.data),
    refetchInterval: 30000,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['notifications'] }).then(() =>
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] })
    );

  const readMutation = useMutation({
    mutationFn: (id) => api.put(`/tenant/notifications/${id}/read`),
    onSuccess: refresh,
    onError: (e) => toast.error('Action failed', errorMessage(e)),
  });

  const readAllMutation = useMutation({
    mutationFn: () => api.put('/tenant/notifications/read-all'),
    onSuccess: () => {
      refresh();
      toast.success('All notifications marked as read');
    },
    onError: (e) => toast.error('Action failed', errorMessage(e)),
  });

  const all = data?.notifications || [];
  const unreadCount = data?.unreadCount ?? 0;
  const list = filter === 'unread' ? all.filter((n) => !n.readAt) : all;

  const p = data?.pagination;
  const totalPages = p ? Math.max(1, Math.ceil(p.total / p.limit)) : 1;
  const pagination = p && { ...p, totalPages, hasNext: p.page < totalPages, hasPrev: p.page > 1 };

  return (
    <div>
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`}
        actions={
          unreadCount > 0 && (
            <Button variant="outline" onClick={() => readAllMutation.mutate()} disabled={readAllMutation.isPending}>
              <CheckCheck className="h-4 w-4" />
              {readAllMutation.isPending ? 'Marking...' : 'Mark all read'}
            </Button>
          )
        }
      />

      <div className="mb-4">
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">
              Unread {unreadCount > 0 && <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">{unreadCount}</span>}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <ErrorText error={error || readMutation.error || readAllMutation.error} />

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title={filter === 'unread' ? 'You are all caught up' : 'No notifications'}
            description={filter === 'unread' ? 'Every alert has been reviewed.' : 'System and operational alerts will show here.'}
            className="border-0 rounded-none"
          />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {list.map((n) => {
              const unread = !n.readAt;
              return (
                <li
                  key={n.id}
                  className={cn(
                    'flex items-start gap-3.5 px-4 sm:px-5 py-3.5 transition-colors',
                    unread && 'bg-primary/[0.03] dark:bg-primary/[0.06]'
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 rounded-lg p-2 shrink-0',
                      unread ? 'bg-primary/10 text-primary' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    )}
                  >
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={cn('text-sm text-slate-900 dark:text-white flex items-center gap-2', unread ? 'font-semibold' : 'font-medium')}>
                        {n.title}
                        {unread && <span className="h-2 w-2 rounded-full bg-primary" />}
                      </p>
                      <span className="shrink-0 text-xs text-slate-400 tabular-nums">{formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300 break-words">{n.message}</p>
                  </div>
                  {unread && (
                    <Button
                      variant="ghost"
                      size="xs"
                      className="shrink-0 text-primary"
                      disabled={readMutation.isPending}
                      onClick={() => readMutation.mutate(n.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Pagination pagination={pagination} onPage={setPage} />
      </Card>
    </div>
  );
}
