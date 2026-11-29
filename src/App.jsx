import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ClickSpark } from '@/components/ui/react-bits';
import { InteractiveCursor, LiveAtmosphere } from '@/components/ui/interactive-effects';
import { FeatureRoute, PermissionRoute } from '@/components/shared/FeatureGate';
import { LockedFeatureModal } from '@/components/shared/LockedFeature';
import { FEATURE, ROLES_PERMISSION } from '@/lib/features';
import { ensureFreshSession, refreshEnabledFeatures, refreshPlatformProfile } from '@/lib/api';
import PricingPage from '@/pages/PricingPage';
import { ProtectedRoute, PublicRoute } from '@/components/shared/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuthStore } from '@/stores/authStore';
import LoginPage from '@/pages/LoginPage';

// Tenant pages
import DashboardPage from '@/pages/DashboardPage';
import ResidentsPage from '@/pages/ResidentsPage';
import PropertyPage from '@/pages/PropertyPage';
import RentPage from '@/pages/RentPage';
import ComplaintsPage from '@/pages/ComplaintsPage';
import StaffPage from '@/pages/StaffPage';
import FinancePage from '@/pages/FinancePage';
import VisitorsPage from '@/pages/VisitorsPage';
import InventoryPage from '@/pages/InventoryPage';
import MaintenancePage from '@/pages/MaintenancePage';
import DocumentsPage from '@/pages/DocumentsPage';
import NotificationsPage from '@/pages/NotificationsPage';
import SubscriptionPage from '@/pages/SubscriptionPage';
import PaymentSettingsPage from '@/pages/PaymentSettingsPage';
import DiscountsPage from '@/pages/DiscountsPage';
import PromotionsPage from '@/pages/PromotionsPage';
import FoodMenuPage from '@/pages/FoodMenuPage';
import RolesPage from '@/pages/RolesPage';
import BedMapPage from '@/pages/BedMapPage';

// Platform (super admin) pages
import PlatformDashboardPage from '@/pages/PlatformDashboardPage';
import PlatformTenantsPage from '@/pages/PlatformTenantsPage';
import PlatformBillingPage from '@/pages/PlatformBillingPage';
import PlatformTenantDetailPage from '@/pages/PlatformTenantDetailPage';
import PlatformSettingsPage from '@/pages/PlatformSettingsPage';
import PlatformFeaturesPage from '@/pages/PlatformFeaturesPage';
import EmployeesPage from '@/pages/EmployeesPage';
import EmployeeDetailPage from '@/pages/EmployeeDetailPage';
import OrgChartPage from '@/pages/OrgChartPage';
import PlatformRolesPage from '@/pages/PlatformRolesPage';
import TeamReportPage from '@/pages/TeamReportPage';
import ActivityLogPage from '@/pages/ActivityLogPage';
import LoginHistoryPage from '@/pages/LoginHistoryPage';
import ChangePasswordPage from '@/pages/ChangePasswordPage';
import ProfilePage from '@/pages/ProfilePage';
import { RequirePermission } from '@/components/team/common';
import { PERM } from '@/lib/permissions';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60000,
      refetchOnWindowFocus: false,
    },
  },
});

// Routes for platform employees. Every page is guarded by permissions (never by role names).
const guard = (any, el) => <RequirePermission any={any}>{el}</RequirePermission>;
function PlatformRoutes() {
  return (
    <Route element={<DashboardLayout />}>
      <Route index element={<PlatformDashboardPage />} />
      <Route path="tenants" element={guard([PERM.TENANTS_READ], <PlatformTenantsPage />)} />
      <Route path="tenants/:id" element={guard([PERM.TENANTS_READ], <PlatformTenantDetailPage />)} />
      <Route path="employees" element={guard([PERM.EMPLOYEES_READ], <EmployeesPage />)} />
      <Route path="employees/:id" element={guard([PERM.EMPLOYEES_READ], <EmployeeDetailPage />)} />
      <Route path="org-chart" element={guard([PERM.EMPLOYEES_READ], <OrgChartPage />)} />
      <Route path="platform-roles" element={guard([PERM.ROLES_MANAGE], <PlatformRolesPage />)} />
      <Route path="team-report" element={guard([PERM.REPORTS_READ], <TeamReportPage />)} />
      <Route path="activity" element={guard([PERM.AUDIT_READ], <ActivityLogPage />)} />
      <Route path="sign-ins" element={guard([PERM.AUDIT_READ], <LoginHistoryPage />)} />
      <Route path="billing" element={guard([PERM.BILLING_READ], <PlatformBillingPage />)} />
      <Route path="billing-settings" element={guard([PERM.BILLING_READ], <PlatformSettingsPage />)} />
      <Route path="features" element={guard([PERM.BILLING_READ], <PlatformFeaturesPage />)} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="change-password" element={<ChangePasswordPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  );
}

// A new employee must replace the temporary password before anything else.
function ForcedPasswordRoutes() {
  return <Route path="*" element={<ChangePasswordPage forced />} />;
}
// Routes available to a tenant user (PG admin / staff).
function TenantRoutes({ hasRoles }) {
  return (
    <Route element={<DashboardLayout />}>
      <Route index element={<DashboardPage />} />
      <Route path="residents" element={<ResidentsPage />} />
      <Route path="property" element={<PropertyPage />} />
      <Route path="buildings" element={<PropertyPage />} />
      <Route path="floors" element={<PropertyPage />} />
      <Route path="rooms" element={<PropertyPage />} />
      <Route path="beds" element={<PropertyPage />} />
      <Route path="bed-map" element={<BedMapPage />} />
      <Route path="rent" element={<RentPage />} />
      <Route path="complaints" element={<FeatureRoute code={FEATURE.COMPLAINTS}><ComplaintsPage /></FeatureRoute>} />
      <Route path="staff" element={<FeatureRoute code={FEATURE.STAFF}><StaffPage /></FeatureRoute>} />
      <Route path="finance" element={<FeatureRoute code={FEATURE.FINANCE}><FinancePage /></FeatureRoute>} />
      <Route path="visitors" element={<FeatureRoute code={FEATURE.VISITORS}><VisitorsPage /></FeatureRoute>} />
      <Route path="inventory" element={<FeatureRoute code={FEATURE.INVENTORY}><InventoryPage /></FeatureRoute>} />
      <Route path="maintenance" element={<FeatureRoute code={FEATURE.MAINTENANCE}><MaintenancePage /></FeatureRoute>} />
      <Route path="documents" element={<FeatureRoute code={FEATURE.DOCUMENTS}><DocumentsPage /></FeatureRoute>} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="subscription" element={<SubscriptionPage />} />
      <Route path="payment-settings" element={<PaymentSettingsPage />} />
      <Route path="discounts" element={<FeatureRoute code={FEATURE.DISCOUNTS}><DiscountsPage /></FeatureRoute>} />
      <Route path="promotions" element={<FeatureRoute code={FEATURE.PROMOTIONS}><PromotionsPage /></FeatureRoute>} />
      <Route path="food-menu" element={<FeatureRoute code={FEATURE.FOOD_MENU}><FoodMenuPage /></FeatureRoute>} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="change-password" element={<ChangePasswordPage />} />
      <Route path="roles" element={<PermissionRoute allowed={hasRoles}><RolesPage /></PermissionRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  );
}

function AppRoutes() {
  const scope = useAuthStore((s) => s.user?.scope);
  const isPlatform = scope === 'PLATFORM';
  const hasRoles = useAuthStore((s) => (s.user?.permissions || []).includes(ROLES_PERMISSION));
  const token = useAuthStore((s) => s.accessToken);

  // Refresh the enabled feature list on app start (tenant users), and purge query cache on sign-out/user switch.
  useEffect(() => {
    if (!token) {
      queryClient.clear();
      return;
    }
    if (isPlatform) refreshPlatformProfile(); else refreshEnabledFeatures();
  }, [token, isPlatform]);
  const mustChangePassword = useAuthStore((s) => isPlatform && !!s.user?.mustChangePassword);

  return (
    <Routes>
      <Route path="/pricing" element={<PricingPage />} />
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        {isPlatform ? (mustChangePassword ? ForcedPasswordRoutes() : PlatformRoutes()) : TenantRoutes({ hasRoles })}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// Locked Feature modal for any FEATURE_NOT_ENABLED response (tenant users only).
function GlobalFeatureModal() {
  const scope = useAuthStore((s) => s.user?.scope);
  return scope && scope !== 'PLATFORM' ? <LockedFeatureModal /> : null;
}

export default function App() {
  // Keep active session silently refreshed while logged in — never auto-logout until manual sign out
  useEffect(() => {
    useAuthStore.getState().checkSession();
    const keepAlive = () => {
      if (useAuthStore.getState().refreshToken) {
        ensureFreshSession().catch(() => {});
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') keepAlive();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(keepAlive, 8 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LiveAtmosphere />
      <InteractiveCursor />
      <ClickSpark sparkColor="#D4AF37" sparkCount={8} sparkRadius={20}>
        <BrowserRouter>
          <div className="relative z-[1]">
            <AppRoutes />
            <GlobalFeatureModal />
          </div>
        </BrowserRouter>
      </ClickSpark>
    </QueryClientProvider>
  );
}
