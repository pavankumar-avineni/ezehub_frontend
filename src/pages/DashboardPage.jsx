import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2, Users, MessageSquare, BedDouble, IndianRupee, UserCheck,
  UserPlus, ArrowRight, Map as MapIcon, CreditCard, ShieldCheck,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCardSkeleton, Skeleton } from '@/components/ui/skeleton';
import { FormAlert } from '@/components/shared/FormAlert';
import { formatCurrency } from '@/lib/utils';
import { useFeature, usePermission } from '@/hooks/useFeature';
import { FEATURE } from '@/lib/features';

export default function DashboardPage() {
  const navigate = useNavigate();
  const hasStaff = useFeature(FEATURE.STAFF);
  const hasComplaints = useFeature(FEATURE.COMPLAINTS);
  const hasVisitors = useFeature(FEATURE.VISITORS);
  const hasReports = useFeature(FEATURE.REPORTS);
  const canReports = usePermission('reports:read');
  const canCreateResident = usePermission('residents:create');
  const canBedMap = usePermission('beds:manage');
  const canRent = usePermission('rent:manage');

  const { data, isLoading, error } = useQuery({
    queryKey: ['tenant-dashboard'],
    queryFn: async () => (await api.get('/tenant/dashboard')).data.data,
  });

  const { data: occupancyReport, isLoading: occLoading } = useQuery({
    queryKey: ['occupancy-report'],
    queryFn: async () => (await api.get('/tenant/reports/occupancy')).data.data,
    enabled: hasReports && canReports,
  });

  const chartData = useMemo(() => {
    if (!Array.isArray(occupancyReport)) return [];
    return occupancyReport.map((item) => ({
      name: item.building?.name || item.building?.code || 'Property',
      Occupied: Number(item.occupiedBeds || 0),
      Available: Number(item.availableBeds || 0),
      rate: Number(item.occupancyRate || 0),
    }));
  }, [occupancyReport]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Real-time operational metrics across your PG workspace"
        actions={
          <>
            {canBedMap && (
              <Button variant="outline" size="sm" onClick={() => navigate('/bed-map')}>
                <MapIcon className="h-4 w-4" /> Bed Map
              </Button>
            )}
            {canRent && (
              <Button variant="outline" size="sm" onClick={() => navigate('/rent')}>
                <CreditCard className="h-4 w-4" /> Rent & Proofs
              </Button>
            )}
            {canCreateResident && (
              <Button size="sm" onClick={() => navigate('/residents')}>
                <UserPlus className="h-4 w-4" /> Manage Residents
              </Button>
            )}
          </>
        }
      />

      {error && <FormAlert error={error} />}

      {isLoading ? (
        <StatCardSkeleton count={6} className="sm:grid-cols-2 lg:grid-cols-3" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="PG Property"
            value={data?.totalBuildings ?? 0}
            subtitle="Active property setup"
            icon={Building2}
            tone="blue"
            onClick={() => navigate('/property')}
          />
          <StatCard
            title="Active Residents"
            value={data?.activeResidents ?? 0}
            subtitle={`${data?.totalResidents ?? 0} total profiles`}
            icon={Users}
            tone="emerald"
            onClick={() => navigate('/residents')}
          />
          <StatCard
            title="Occupancy Rate"
            value={`${data?.occupancyRate ?? 0}%`}
            subtitle="Across configured beds"
            icon={BedDouble}
            tone="indigo"
            onClick={canBedMap ? () => navigate('/bed-map') : undefined}
          />
          <StatCard
            title="Pending Rent"
            value={formatCurrency(data?.pendingRent)}
            subtitle="Outstanding balance"
            icon={IndianRupee}
            tone="amber"
            onClick={canRent ? () => navigate('/rent') : undefined}
          />
          {hasStaff && (
            <StatCard
              title="Active Staff"
              value={data?.totalStaff ?? 0}
              subtitle="Team members on roster"
              icon={ShieldCheck}
              tone="slate"
              onClick={() => navigate('/staff')}
            />
          )}
          {hasComplaints && (
            <StatCard
              title="Open Complaints"
              value={data?.openComplaints ?? 0}
              subtitle="Pending resolution"
              icon={MessageSquare}
              tone={Number(data?.openComplaints) > 0 ? 'rose' : 'emerald'}
              onClick={() => navigate('/complaints')}
            />
          )}
          {hasVisitors && (
            <StatCard
              title="Today's Visitors"
              value={data?.todayVisitors ?? 0}
              subtitle="Checked in today"
              icon={UserCheck}
              tone="blue"
              onClick={() => navigate('/visitors')}
            />
          )}
        </div>
      )}

      {/* Building Occupancy Visualization (when Reports is enabled) */}
      {hasReports && canReports && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Building Occupancy Breakdown</CardTitle>
              <CardDescription>Occupied vs available beds per building</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/property')}>
              Rooms &amp; Beds <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {occLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : chartData.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Add buildings and beds to track per-building occupancy.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.75rem',
                        color: 'hsl(var(--foreground))',
                      }}
                    />
                    <Bar dataKey="Occupied" stackId="beds" fill="#18181b" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="Available" stackId="beds" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
