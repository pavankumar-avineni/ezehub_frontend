import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, Plus, IndianRupee, Wallet, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import api from '@/lib/api';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { DataToolbar } from '@/components/shared/DataToolbar';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormAlert } from '@/components/shared/FormAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatCardSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatDate } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/hooks/useToast';

export default function FinancePage() {
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split('T')[0];

  const [buildingId, setBuildingId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [incomePage, setIncomePage] = useState(1);
  const [expensePage, setExpensePage] = useState(1);

  const [incomeOpen, setIncomeOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);

  const [incomeForm, setIncomeForm] = useState({
    buildingId: '', category: 'RENT', amount: '', description: '', date: today, reference: '',
  });
  const [expenseForm, setExpenseForm] = useState({
    buildingId: '', category: 'MAINTENANCE', amount: '', description: '', date: today, reference: '',
  });

  const { data: buildings } = useQuery({
    queryKey: ['buildings-list'],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 100 } })).data.data,
  });

  const { data: dashboard, isLoading: dashLoading } = useQuery({
    queryKey: ['finance-dashboard', startDate, endDate],
    queryFn: async () =>
      (await api.get('/tenant/finance/dashboard', {
        params: {
          ...(startDate && { startDate }),
          ...(endDate && { endDate }),
        },
      })).data.data,
  });

  const { data: income, isLoading: incomeLoading } = useQuery({
    queryKey: ['finance-income', incomePage, buildingId, startDate, endDate],
    queryFn: async () =>
      (await api.get('/tenant/finance/income', {
        params: {
          page: incomePage,
          limit: 15,
          ...(buildingId && { buildingId }),
          ...(startDate && { startDate }),
          ...(endDate && { endDate }),
        },
      })).data,
  });

  const { data: expenses, isLoading: expensesLoading } = useQuery({
    queryKey: ['finance-expenses', expensePage, buildingId, startDate, endDate],
    queryFn: async () =>
      (await api.get('/tenant/finance/expenses', {
        params: {
          page: expensePage,
          limit: 15,
          ...(buildingId && { buildingId }),
          ...(startDate && { startDate }),
          ...(endDate && { endDate }),
        },
      })).data,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['finance-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['finance-income'] });
    queryClient.invalidateQueries({ queryKey: ['finance-expenses'] });
  };

  const createIncomeMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/finance/income', payload),
    onSuccess: () => {
      invalidateAll();
      setIncomeOpen(false);
      setIncomeForm({ buildingId: '', category: 'RENT', amount: '', description: '', date: today, reference: '' });
      toast.success('Income entry saved');
    },
    onError: (e) => toast.error('Failed to record income', errorMessage(e)),
  });

  const createExpenseMutation = useMutation({
    mutationFn: (payload) => api.post('/tenant/finance/expenses', payload),
    onSuccess: () => {
      invalidateAll();
      setExpenseOpen(false);
      setExpenseForm({ buildingId: '', category: 'MAINTENANCE', amount: '', description: '', date: today, reference: '' });
      toast.success('Expense entry saved');
    },
    onError: (e) => toast.error('Failed to record expense', errorMessage(e)),
  });

  const handleIncomeSubmit = (e) => {
    e.preventDefault();
    createIncomeMutation.mutate({
      buildingId: incomeForm.buildingId || undefined,
      category: incomeForm.category,
      amount: Number(incomeForm.amount),
      description: incomeForm.description || undefined,
      date: new Date(incomeForm.date).toISOString(),
      reference: incomeForm.reference || undefined,
    });
  };

  const handleExpenseSubmit = (e) => {
    e.preventDefault();
    createExpenseMutation.mutate({
      buildingId: expenseForm.buildingId || undefined,
      category: expenseForm.category,
      amount: Number(expenseForm.amount),
      description: expenseForm.description || undefined,
      date: new Date(expenseForm.date).toISOString(),
      reference: expenseForm.reference || undefined,
    });
  };

  const categoryChartData = useMemo(() => {
    const inc = (dashboard?.incomeByCategory || []).map((c) => ({
      name: c.category,
      amount: Number(c._sum?.amount || 0),
      type: 'income',
    }));
    const exp = (dashboard?.expensesByCategory || []).map((c) => ({
      name: c.category,
      amount: Number(c._sum?.amount || 0),
      type: 'expense',
    }));
    return [...inc, ...exp];
  }, [dashboard]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Ledger"
        description="Track property income, operating expenses, and net cash flow"
        actions={
          <>
            <Button variant="success" onClick={() => setIncomeOpen(true)}>
              <Plus className="h-4 w-4" /> Add Income
            </Button>
            <Button variant="outline" onClick={() => setExpenseOpen(true)} className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400">
              <Plus className="h-4 w-4" /> Add Expense
            </Button>
          </>
        }
      />

      <DataToolbar
        filters={
          <>
            <NativeSelect
              value={buildingId}
              onChange={(e) => { setBuildingId(e.target.value); setIncomePage(1); setExpensePage(1); }}
              className="w-44"
              aria-label="Filter building"
            >
              <option value="">All Buildings</option>
              {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </NativeSelect>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>From</span>
              <Input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setIncomePage(1); setExpensePage(1); }} className="w-36" />
              <span>To</span>
              <Input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setIncomePage(1); setExpensePage(1); }} className="w-36" />
              {(startDate || endDate || buildingId) && (
                <Button variant="ghost" size="xs" onClick={() => { setStartDate(''); setEndDate(''); setBuildingId(''); }}>
                  Clear
                </Button>
              )}
            </div>
          </>
        }
      />

      {dashLoading ? (
        <StatCardSkeleton count={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Income" value={formatCurrency(dashboard?.totalIncome)} icon={TrendingUp} tone="emerald" />
          <StatCard title="Total Expenses" value={formatCurrency(dashboard?.totalExpenses)} icon={TrendingDown} tone="rose" />
          <StatCard title="Net Profit" value={formatCurrency(dashboard?.profit)} icon={Wallet} tone={Number(dashboard?.profit) >= 0 ? 'blue' : 'rose'} />
          <StatCard title="Pending Rent" value={formatCurrency(dashboard?.pendingRent)} icon={IndianRupee} tone="amber" />
        </div>
      )}

      {categoryChartData.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Category Breakdown</CardTitle>
            <CardDescription>Income (green) and expenses (red) grouped by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(v) => formatCurrency(v)}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '0.75rem',
                      color: 'hsl(var(--foreground))',
                    }}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                    {categoryChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.type === 'income' ? '#10b981' : '#e11d48'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">Side-by-Side</TabsTrigger>
          <TabsTrigger value="income">Income ({income?.pagination?.total ?? income?.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="expenses">Expenses ({expenses?.pagination?.total ?? expenses?.data?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800">
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Recent Income</h3>
                <Badge variant="success">Credits</Badge>
              </div>
              {incomeLoading ? (
                <TableSkeleton rows={5} cols={4} />
              ) : (income?.data || []).length === 0 ? (
                <EmptyState icon={TrendingUp} title="No income recorded" className="border-0 rounded-none" />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>Description</TableHead><TableHead>Category</TableHead><TableHead>Amount</TableHead><TableHead>Date</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {income.data.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium text-slate-900 dark:text-white">
                            {r.description || 'Income'}
                            {r.building?.name && <p className="text-xs text-slate-400 font-normal">{r.building.name}</p>}
                          </TableCell>
                          <TableCell><Badge variant="success">{r.category}</Badge></TableCell>
                          <TableCell className="text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">{formatCurrency(r.amount)}</TableCell>
                          <TableCell className="tabular-nums">{formatDate(r.date)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Pagination pagination={income?.pagination} onPage={setIncomePage} />
                </>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800">
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Recent Expenses</h3>
                <Badge variant="destructive">Debits</Badge>
              </div>
              {expensesLoading ? (
                <TableSkeleton rows={5} cols={4} />
              ) : (expenses?.data || []).length === 0 ? (
                <EmptyState icon={TrendingDown} title="No expenses recorded" className="border-0 rounded-none" />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>Description</TableHead><TableHead>Category</TableHead><TableHead>Amount</TableHead><TableHead>Date</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {expenses.data.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium text-slate-900 dark:text-white">
                            {r.description || 'Expense'}
                            {r.building?.name && <p className="text-xs text-slate-400 font-normal">{r.building.name}</p>}
                          </TableCell>
                          <TableCell><Badge variant="destructive">{r.category}</Badge></TableCell>
                          <TableCell className="text-rose-600 dark:text-rose-400 font-semibold tabular-nums">{formatCurrency(r.amount)}</TableCell>
                          <TableCell className="tabular-nums">{formatDate(r.date)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Pagination pagination={expenses?.pagination} onPage={setExpensePage} />
                </>
              )}
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="income">
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Description</TableHead><TableHead>Building</TableHead><TableHead>Category</TableHead><TableHead>Reference</TableHead><TableHead>Amount</TableHead><TableHead>Date</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(income?.data || []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.description || 'Income'}</TableCell>
                    <TableCell>{r.building?.name || 'Common'}</TableCell>
                    <TableCell><Badge variant="success">{r.category}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{r.reference || '-'}</TableCell>
                    <TableCell className="text-emerald-600 font-semibold tabular-nums">{formatCurrency(r.amount)}</TableCell>
                    <TableCell className="tabular-nums">{formatDate(r.date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination pagination={income?.pagination} onPage={setIncomePage} />
          </Card>
        </TabsContent>

        <TabsContent value="expenses">
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Description</TableHead><TableHead>Building</TableHead><TableHead>Category</TableHead><TableHead>Reference</TableHead><TableHead>Amount</TableHead><TableHead>Date</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(expenses?.data || []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.description || 'Expense'}</TableCell>
                    <TableCell>{r.building?.name || 'Common'}</TableCell>
                    <TableCell><Badge variant="destructive">{r.category}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{r.reference || '-'}</TableCell>
                    <TableCell className="text-rose-600 font-semibold tabular-nums">{formatCurrency(r.amount)}</TableCell>
                    <TableCell className="tabular-nums">{formatDate(r.date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination pagination={expenses?.pagination} onPage={setExpensePage} />
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Income Dialog */}
      <Dialog open={incomeOpen} onOpenChange={setIncomeOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Record Income</DialogTitle></DialogHeader>
          <form onSubmit={handleIncomeSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Building (Optional)</Label>
              <NativeSelect value={incomeForm.buildingId} onChange={(e) => setIncomeForm({ ...incomeForm, buildingId: e.target.value })}>
                <option value="">All / Common</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category *</Label>
                <NativeSelect value={incomeForm.category} onChange={(e) => setIncomeForm({ ...incomeForm, category: e.target.value })} required>
                  {['RENT', 'DEPOSIT', 'AMENITY', 'LAUNDRY', 'PARKING', 'PENALTY', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Amount (₹) *</Label>
                <Input type="number" min="1" step="any" placeholder="10000" value={incomeForm.amount} onChange={(e) => setIncomeForm({ ...incomeForm, amount: e.target.value })} required />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Date *</Label><Input type="date" value={incomeForm.date} onChange={(e) => setIncomeForm({ ...incomeForm, date: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Reference / Mode</Label><Input placeholder="UPI / Ref#" value={incomeForm.reference} onChange={(e) => setIncomeForm({ ...incomeForm, reference: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5"><Label>Description</Label><Input placeholder="Deposit for Room 101" value={incomeForm.description} onChange={(e) => setIncomeForm({ ...incomeForm, description: e.target.value })} /></div>
            {createIncomeMutation.error && <FormAlert error={createIncomeMutation.error} />}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIncomeOpen(false)}>Cancel</Button>
              <Button type="submit" variant="success" disabled={createIncomeMutation.isPending}>
                {createIncomeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Income
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Record Expense</DialogTitle></DialogHeader>
          <form onSubmit={handleExpenseSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Building (Optional)</Label>
              <NativeSelect value={expenseForm.buildingId} onChange={(e) => setExpenseForm({ ...expenseForm, buildingId: e.target.value })}>
                <option value="">All / Common</option>
                {(buildings || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category *</Label>
                <NativeSelect value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })} required>
                  {['MAINTENANCE', 'UTILITIES', 'SALARY', 'SUPPLIES', 'INTERNET', 'FOOD', 'CLEANING', 'TAX', 'RENT', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Amount (₹) *</Label>
                <Input type="number" min="1" step="any" placeholder="3500" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} required />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Date *</Label><Input type="date" value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Reference / Bill#</Label><Input placeholder="Bill #1042" value={expenseForm.reference} onChange={(e) => setExpenseForm({ ...expenseForm, reference: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5"><Label>Description</Label><Input placeholder="Electricity bill" value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} /></div>
            {createExpenseMutation.error && <FormAlert error={createExpenseMutation.error} />}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setExpenseOpen(false)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={createExpenseMutation.isPending}>
                {createExpenseMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
