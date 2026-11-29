import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard, Users, Building2, IndianRupee, MessageSquare, UserCog,
  Wallet, LogOut, Moon, Sun, ChevronLeft, ChevronRight, UserCheck, Package,
  Lock, SlidersHorizontal, ToggleRight, Network, BarChart3, History, KeyRound,
  Wrench, FileText, Bell, CreditCard, Settings, Percent, Megaphone,
  UtensilsCrossed, Shield, Map as MapIcon, Menu, X, User, Key, ChevronDown,
  Search, Bed, ArrowRight,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import api from '@/lib/api';
import { FEATURE, ROLES_PERMISSION, isCoreFeature } from '@/lib/features';
import { PERM } from '@/lib/permissions';
import { useEnabledFeatures } from '@/hooks/useFeature';
import { TrialBanner } from '@/components/shared/TrialBanner';
import { CommandPalette } from '@/components/shared/CommandPalette';
import { OnboardingWizard } from '@/components/shared/OnboardingWizard';
import { PageTransition } from '@/components/ui/interactive-effects';

const tenantNavGroups = [
  {
    label: 'Overview',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard', permission: null },
      { to: '/notifications', icon: Bell, label: 'Notifications', permission: null },
    ],
  },
  {
    label: 'PG & Stays',
    items: [
      { to: '/property', icon: Bed, label: 'Rooms & Beds', permission: 'buildings:read' },
      { to: '/bed-map', icon: MapIcon, label: 'Bed Map', permission: 'beds:manage' },
      { to: '/residents', icon: Users, label: 'Residents', permission: 'residents:read' },
    ],
  },
  {
    label: 'Billing & Finance',
    items: [
      { to: '/rent', icon: IndianRupee, label: 'Rent & Payments', permission: 'rent:manage' },
      { to: '/finance', icon: Wallet, label: 'Finance', permission: 'finance:read', feature: FEATURE.FINANCE },
      { to: '/discounts', icon: Percent, label: 'Discounts', permission: null, feature: FEATURE.DISCOUNTS },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/complaints', icon: MessageSquare, label: 'Complaints', permission: 'complaints:read', feature: FEATURE.COMPLAINTS },
      { to: '/maintenance', icon: Wrench, label: 'Maintenance', permission: 'maintenance:manage', feature: FEATURE.MAINTENANCE },
      { to: '/staff', icon: UserCog, label: 'Staff', permission: 'staff:manage', feature: FEATURE.STAFF },
      { to: '/visitors', icon: UserCheck, label: 'Visitors', permission: 'visitors:manage', feature: FEATURE.VISITORS },
      { to: '/inventory', icon: Package, label: 'Inventory', permission: 'inventory:manage', feature: FEATURE.INVENTORY },
      { to: '/food-menu', icon: UtensilsCrossed, label: 'Food Menu', permission: null, feature: FEATURE.FOOD_MENU },
      { to: '/documents', icon: FileText, label: 'Documents', permission: 'documents:manage', feature: FEATURE.DOCUMENTS },
      { to: '/promotions', icon: Megaphone, label: 'Promotions', permission: null, feature: FEATURE.PROMOTIONS },
    ],
  },
  {
    label: 'Settings',
    items: [
      { to: '/roles', icon: Shield, label: 'Roles & IAM Access', permission: ROLES_PERMISSION },
      { to: '/payment-settings', icon: Settings, label: 'Payment Settings', permission: null },
      { to: '/subscription', icon: CreditCard, label: 'Subscription', permission: null },
    ],
  },
];

const platformNavGroups = [
  {
    label: 'Overview',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard', permission: null },
      { to: '/team-report', icon: BarChart3, label: 'Team Report', permission: PERM.REPORTS_READ },
    ],
  },
  {
    label: 'Tenants & Billing',
    items: [
      { to: '/tenants', icon: Building2, label: 'Tenants', permission: PERM.TENANTS_READ },
      { to: '/billing', icon: CreditCard, label: 'Billing', permission: PERM.BILLING_READ },
      { to: '/billing-settings', icon: SlidersHorizontal, label: 'Billing Settings', permission: PERM.BILLING_READ },
      { to: '/features', icon: ToggleRight, label: 'Feature Catalog', permission: PERM.BILLING_READ },
    ],
  },
  {
    label: 'Team & Audit',
    items: [
      { to: '/employees', icon: Users, label: 'Employees', permission: PERM.EMPLOYEES_READ },
      { to: '/org-chart', icon: Network, label: 'Org Chart', permission: PERM.EMPLOYEES_READ },
      { to: '/platform-roles', icon: Shield, label: 'Roles & Access', permission: PERM.ROLES_MANAGE },
      { to: '/activity', icon: History, label: 'Activity Log', permission: PERM.AUDIT_READ },
      { to: '/sign-ins', icon: KeyRound, label: 'Sign-in History', permission: PERM.AUDIT_READ },
    ],
  },
];

export function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('ezehub-sidebar-collapsed') === '1'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardSnoozed, setWizardSnoozed] = useState(false);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('ezehub-theme') === 'dark'; } catch { return false; }
  });

  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const enabledFeatures = useEnabledFeatures();
  const { data: me } = useQuery({
    queryKey: ['me', user?.id],
    queryFn: async () => (await api.get('/auth/me')).data.data,
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });

  const isPlatform = user?.scope === 'PLATFORM';
  const canCreateBuilding = (user?.permissions || []).includes('buildings:create');

  const { data: onboardingBuildings, isLoading: obLoading } = useQuery({
    queryKey: ['onboarding-buildings', user?.id],
    queryFn: async () => (await api.get('/tenant/buildings', { params: { limit: 1 } })).data.data,
    enabled: !!user?.id && !isPlatform && canCreateBuilding,
  });

  useEffect(() => {
    if (!isPlatform && canCreateBuilding && !obLoading && Array.isArray(onboardingBuildings)) {
      if (onboardingBuildings.length === 0 && !wizardSnoozed) {
        setWizardOpen(true);
      } else if (onboardingBuildings.length > 0 && wizardOpen) {
        setWizardOpen(false);
      }
    }
  }, [isPlatform, canCreateBuilding, obLoading, onboardingBuildings, wizardSnoozed, wizardOpen]);

  const { data: unread } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: async () => (await api.get('/tenant/notifications', { params: { limit: 1 } })).data.data?.unreadCount ?? 0,
    enabled: !!user && !isPlatform,
    refetchInterval: 30000,
  });

  const isLocked = (feature) =>
    !!feature && !isCoreFeature(feature) && Array.isArray(enabledFeatures) && !enabledFeatures.includes(feature);

  const navGroups = useMemo(() => {
    const base = isPlatform ? platformNavGroups : tenantNavGroups;
    const userPerms = user?.permissions || [];
    return base
      .map((group) => ({
        ...group,
        items: group.items.filter(({ permission }) => !permission || userPerms.includes(permission)),
      }))
      .filter((group) => group.items.length > 0);
  }, [isPlatform, user?.permissions]);

  const orgLabel = isPlatform ? 'Platform Console' : (user?.tenant?.name || 'Tenant Workspace');
  const brandSub = isPlatform ? 'Super Admin' : (user?.tenant?.name || 'Operations');
  const fullName = `${me?.firstName ?? user?.firstName ?? ''} ${me?.lastName ?? user?.lastName ?? ''}`.trim();
  const avatarSrc = me?.avatar || user?.avatar;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('ezehub-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);

  useEffect(() => {
    try { localStorage.setItem('ezehub-sidebar-collapsed', collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMobileOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleLogout = async () => {
    try {
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch { /* ignore */ }
    queryClient.clear();
    logout();
    navigate('/login');
  };

  const extraCommandActions = useMemo(() => {
    const acts = [];
    if (!isPlatform && canCreateBuilding && Array.isArray(onboardingBuildings) && onboardingBuildings.length === 0) {
      acts.push({
        id: 'open-wizard',
        label: 'Launch Guided PG Setup',
        keywords: 'onboarding wizard tour setup pg',
        icon: Building2,
        onSelect: () => { setWizardSnoozed(false); setWizardOpen(true); },
      });
    }
    return acts;
  }, [isPlatform, canCreateBuilding, onboardingBuildings]);

  const renderNavContent = (isCollapsed = false) => (
    <div className="relative flex flex-col h-full overflow-hidden">
      {/* Live always-on ambient wave & fade animation in sidebar background */}
      <div aria-hidden="true" className="ezehub-sidebar-waves">
        <div className="ezehub-wave-fade" />
        <svg className="ezehub-wave-svg ezehub-wave-1" viewBox="0 0 240 600" preserveAspectRatio="none">
          <path d="M0,120 C75,180 165,60 240,140 L240,600 L0,600 Z" />
        </svg>
        <svg className="ezehub-wave-svg ezehub-wave-2" viewBox="0 0 240 600" preserveAspectRatio="none">
          <path d="M0,260 C90,200 150,340 240,260 L240,600 L0,600 Z" />
        </svg>
      </div>

      {/* Brand header */}
      <div className="relative z-10 flex h-14 items-center justify-between border-b border-white/[0.08] px-3.5 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 min-w-0 text-left group"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-[#C89B3C] to-[#E5C158] text-xs font-bold text-zinc-950 shadow-xs transition-transform group-hover:scale-105">
            E
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="text-[14px] font-semibold tracking-tight text-zinc-50 block leading-tight">
                EzeHub
              </span>
              <span className="text-[11px] text-zinc-400 truncate max-w-[140px] block">
                {brandSub}
              </span>
            </div>
          )}
        </button>
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-md p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.08]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Grouped navigation */}
      <nav aria-label="Primary navigation" className="relative z-10 flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <p className="px-2.5 mb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(({ to, icon: Icon, label, feature }) => {
                const locked = isLocked(feature);
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    title={isCollapsed ? (locked ? `${label} (Add-on)` : label) : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors',
                        isCollapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-amber-500/15 text-amber-300 font-medium shadow-xs'
                          : 'text-zinc-300 hover:bg-white/[0.06] hover:text-amber-100 font-normal',
                        locked && !isActive && 'opacity-55'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && !isCollapsed && (
                          <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#D4AF37]" />
                        )}
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={isActive ? 2 : 1.7} />
                        {!isCollapsed && <span className="flex-1 truncate">{label}</span>}
                        {to === '/notifications' && unread > 0 && (
                          isCollapsed ? (
                            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
                          ) : (
                            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-rose-600 dark:text-rose-400 tabular-nums">
                              {unread > 99 ? '99+' : unread}
                            </span>
                          )
                        )}
                        {locked && !isCollapsed && (
                          <Lock className="h-3 w-3 shrink-0 opacity-65" />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom utility bar */}
      <div className="relative z-10 border-t border-white/[0.08] p-2 shrink-0 hidden lg:block">
        <Button
          variant="ghost"
          size="sm"
          className={cn('w-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]', isCollapsed ? 'justify-center px-0' : 'justify-between')}
          onClick={() => setCollapsed((c) => !c)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {!isCollapsed && <span className="text-xs">Collapse sidebar</span>}
          {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-screen overflow-hidden premium-bg">
      {/* Desktop Floating Slightly-Dark Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col glass-sidebar rounded-2xl my-3 ml-3 transition-all duration-200 z-20 shrink-0 overflow-hidden',
          collapsed ? 'w-[64px]' : 'w-60'
        )}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-sm animate-in fade-in-0"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col glass-sidebar rounded-2xl m-2.5 shadow-elevated animate-slide-in overflow-hidden">
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="flex h-14 items-center justify-between gap-3 liquid-glass border-b border-t-0 border-x-0 lg:border lg:rounded-2xl lg:mx-6 lg:mt-3 px-4 sm:px-6 shrink-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                {orgLabel}
              </p>
              {user?.role?.name && (
                <span className="hidden md:inline-flex items-center rounded-md border border-zinc-200 dark:border-white/[0.1] bg-zinc-100/70 dark:bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                  {user.role.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Raycast Command Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick command search"
              className="hidden sm:inline-flex items-center gap-3 rounded-lg border border-zinc-200/90 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.04] hover:border-zinc-300 dark:hover:border-white/[0.18] px-2.5 py-1 text-xs text-zinc-500 dark:text-zinc-400 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5" />
                <span>Quick jump...</span>
              </span>
              <kbd className="rounded border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                ⌘K
              </kbd>
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="sm:hidden"
              aria-label="Quick search"
              onClick={() => setCmdOpen(true)}
            >
              <Search className="h-4 w-4" />
            </Button>

            {!isPlatform && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative"
                aria-label="Notifications"
                onClick={() => navigate('/notifications')}
              >
                <Bell className="h-4 w-4" strokeWidth={1.75} />
                {unread > 0 && (
                  <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rose-500" />
                )}
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setDark((d) => !d)}
            >
              {dark ? (
                <Sun className="h-4 w-4 text-zinc-300" strokeWidth={1.75} />
              ) : (
                <Moon className="h-4 w-4 text-zinc-600" strokeWidth={1.75} />
              )}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg py-1 pl-1.5 pr-2 hover:bg-zinc-100/80 dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <Avatar className="h-7 w-7 border border-zinc-200 dark:border-white/[0.12]">
                    {avatarSrc && <AvatarImage src={avatarSrc} alt={fullName} />}
                    <AvatarFallback className="text-[11px]">
                      {getInitials(me?.firstName ?? user?.firstName, me?.lastName ?? user?.lastName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden sm:block text-left max-w-[130px]">
                    <p className="text-xs font-medium text-zinc-800 dark:text-zinc-100 truncate leading-tight">
                      {fullName || 'Account'}
                    </p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400 hidden sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">{fullName}</p>
                  <p className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400 truncate">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/profile')}>
                  <User className="h-3.5 w-3.5 text-zinc-400" /> My Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/change-password')}>
                  <Key className="h-3.5 w-3.5 text-zinc-400" /> Change Password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-rose-600 dark:text-rose-400 focus:text-rose-600 focus:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1400px] space-y-4">
            {!isPlatform && canCreateBuilding && wizardSnoozed && Array.isArray(onboardingBuildings) && onboardingBuildings.length === 0 && (
              <div className="glass-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-sm">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-700 dark:text-zinc-200 shrink-0">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">Complete your PG workspace setup</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Add PG profile, floors, rooms &amp; bed allocation using the guided flow.</p>
                  </div>
                </div>
                <Button size="sm" onClick={() => { setWizardSnoozed(false); setWizardOpen(true); }}>
                  Resume Setup <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            {!isPlatform && <TrialBanner />}
            <PageTransition routeKey={location.pathname}>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        navGroups={navGroups}
        isLocked={isLocked}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        extraActions={extraCommandActions}
      />

      <OnboardingWizard
        open={wizardOpen}
        onClose={() => { setWizardSnoozed(true); setWizardOpen(false); }}
        onCompleted={() => { setWizardOpen(false); setWizardSnoozed(false); navigate('/property'); }}
      />
    </div>
  );
}
