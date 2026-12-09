import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { queryClient, persistOptions } from "@/lib/queryClient";
import { ThemeProvider } from "@/hooks/useTheme.tsx";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { RequireAuth } from "./components/auth/RequireAuth";
import { SessionExpiredHandler } from "./components/auth/SessionExpiredHandler";
import { RequirePasswordChange } from "./components/auth/RequirePasswordChange";
import { RequireTenant } from "./components/auth/RequireTenant";
import { RequireSuperAdmin } from "./components/auth/RequireSuperAdmin";
import { UpdateChecker } from "./components/updates/UpdateChecker";
// Auth pages
import Login from "./pages/auth/Login";
import SignIn from "./pages/auth/SignIn";
import RequestAccess from "./pages/auth/RequestAccess";
import SelectFarm from "./pages/auth/SelectFarm";
import NoAccess from "./pages/auth/NoAccess";
import ChangePassword from "./pages/auth/ChangePassword";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import SetPassword from "./pages/auth/SetPassword";

// Dashboard pages
import Today from "./pages/dashboard/Today";

// Animal pages
import Animals from "./pages/animals/Animals";
import AnimalDetail from "./pages/animals/AnimalDetail";
import AnimalForm from "./pages/animals/AnimalForm";
import RegisterHealthEvent from "./pages/animals/RegisterHealthEvent";
import EditHealthEvent from "./pages/animals/EditHealthEvent";

// Milk pages
import MilkCollect from "./pages/milk/MilkCollect";
import PendingSync from "./pages/milk/PendingSync";
import MilkPriceForm from "./pages/milk/MilkPriceForm";
import BuyerForm from "./pages/milk/BuyerForm";

// Health pages
import Health from "./pages/health/Health";
import RoleGuard from "./components/auth/RoleGuard";
import HealthEventForm from "./pages/health/HealthEventForm";
import BulkHealthEventForm from "./pages/health/BulkHealthEventForm";

// Reproduction pages
import ReproductionDashboard from "./pages/reproduction/ReproductionDashboard";
import InseminationsList from "./pages/reproduction/InseminationsList";
import InseminationForm from "./pages/reproduction/InseminationForm";
import PendingPregnancyChecks from "./pages/reproduction/PendingPregnancyChecks";
import SireCatalog from "./pages/reproduction/SireCatalog";
import SireForm from "./pages/reproduction/SireForm";
import SireDetail from "./pages/reproduction/SireDetail";
import SireCompare from "./pages/reproduction/SireCompare";
import SemenInventory from "./pages/reproduction/SemenInventory";
import SemenStockForm from "./pages/reproduction/SemenStockForm";

// Settings pages
import Account from "./pages/account/Account";
import Settings from "./pages/settings/Settings";
import NotificationsPage from "./pages/notifications/Notifications";

// Admin pages
import AccessRequestsList from "./pages/admin/AccessRequestsList";
import AccessRequestDetail from "./pages/admin/AccessRequestDetail";

// Other pages
import NotFound from "./pages/NotFound";
import { useSilentRefresh } from "./hooks/useSilentRefresh";
import { useAndroidBackButton } from "./hooks/useAndroidBackButton";
import { useOutboxAutoSync } from "./hooks/useOutboxAutoSync";
import { initConnectivity } from "./services/connectivity";
import { initOutbox } from "./services/outbox";

// Reports and costs are split out of the main bundle (the service worker still
// precaches them, so they open offline too).
const Reports = lazy(() => import("./pages/dashboard/Reports"));
const Costs = lazy(() => import("./pages/costs/Costs"));
const DesignSystem = lazy(() => import("./pages/design/DesignSystem"));

function PageFallback() {
  return (
    <div className="flex min-h-[300px] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}


// Start listening for connectivity changes and load the queued writes from disk
// before anything renders, so the first screen already knows where it stands.
initConnectivity();
void initOutbox();

const App = () => (
  <PersistQueryClientProvider
    client={queryClient}
    persistOptions={persistOptions}
  >
      <ThemeProvider defaultTheme="system" storageKey="lechefacil-ui-theme">
        <TooltipProvider>
          <Toaster />
          <UpdateChecker />
          {/** Activate silent refresh globally */}
          <SilentRefreshActivator />
          {/** Drains the offline write queue whenever it can */}
          <OutboxAutoSyncActivator />
          <BrowserRouter>
        <AndroidBackButtonHandler />
        <SessionExpiredHandler />
        <Routes>
          <Route path="/" element={<RequireAuth><RequireTenant><RequirePasswordChange><AppLayout /></RequirePasswordChange></RequireTenant></RequireAuth>}>
            <Route index element={<Today />} />
            <Route path="dashboard" element={<Today />} />
            <Route path="animals" element={<Animals />} />
            <Route path="animals/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><AnimalForm /></RoleGuard>} />
            <Route path="animals/:id" element={<AnimalDetail />} />
            <Route path="animals/:id/edit" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><AnimalForm /></RoleGuard>} />
            <Route path="animals/:id/health/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER", "VETERINARIAN", "VET"]}><RegisterHealthEvent /></RoleGuard>} />
            <Route path="animals/:id/health/:healthRecordId/edit" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER", "VETERINARIAN", "VET"]}><EditHealthEvent /></RoleGuard>} />
            <Route path="milk/collect" element={<MilkCollect />} />
            <Route path="milk/pending" element={<PendingSync />} />
            {/* Prices live in Configuración; keep old links working */}
            <Route path="milk/prices" element={<Navigate to="/settings?tab=prices" replace />} />
            <Route path="milk/prices/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><MilkPriceForm /></RoleGuard>} />
            <Route path="buyers/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><BuyerForm /></RoleGuard>} />
            <Route path="health" element={<Health />} />
            <Route path="health/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER", "VETERINARIAN", "VET"]}><HealthEventForm /></RoleGuard>} />
            <Route path="health/bulk" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER", "VETERINARIAN", "VET"]}><BulkHealthEventForm /></RoleGuard>} />
            <Route path="reproduction" element={<ReproductionDashboard />} />
            <Route path="reproduction/inseminations" element={<InseminationsList />} />
            <Route path="reproduction/inseminations/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER", "VETERINARIAN", "VET"]}><InseminationForm /></RoleGuard>} />
            <Route path="reproduction/pregnancy-checks" element={<PendingPregnancyChecks />} />
            <Route path="reproduction/sires" element={<SireCatalog />} />
            <Route path="reproduction/sires/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><SireForm /></RoleGuard>} />
            <Route path="reproduction/sires/compare" element={<SireCompare />} />
            <Route path="reproduction/sires/:id" element={<SireDetail />} />
            <Route path="reproduction/sires/:id/edit" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><SireForm /></RoleGuard>} />
            <Route path="reproduction/semen" element={<SemenInventory />} />
            <Route path="reproduction/semen/new" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><SemenStockForm /></RoleGuard>} />
            <Route path="reproduction/semen/:id/edit" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><SemenStockForm /></RoleGuard>} />
            <Route path="reports" element={<Suspense fallback={<PageFallback />}><Reports /></Suspense>} />
            <Route path="costs" element={<RoleGuard allowedRoles={["ADMIN", "MANAGER"]}><Suspense fallback={<PageFallback />}><Costs /></Suspense></RoleGuard>} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="account" element={<Account />} />
            <Route path="settings" element={<Settings />} />
            <Route path="design-system" element={<Suspense fallback={<PageFallback />}><DesignSystem /></Suspense>} />
            <Route
              path="admin/requests"
              element={
                <RequireSuperAdmin>
                  <AccessRequestsList />
                </RequireSuperAdmin>
              }
            />
            <Route
              path="admin/requests/:id"
              element={
                <RequireSuperAdmin>
                  <AccessRequestDetail />
                </RequireSuperAdmin>
              }
            />
          </Route>
          <Route path="/login" element={<Login />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/set-password" element={<SetPassword />} />
          <Route path="/request-access" element={<RequestAccess />} />
          <Route path="/select-farm" element={<SelectFarm />} />
          <Route path="/force-change-password" element={<ChangePassword />} />
          <Route path="/no-access" element={<NoAccess />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </PersistQueryClientProvider>
);

export default App;

// Minimal component to run the silent refresh hook at app root
function SilentRefreshActivator() {
  useSilentRefresh({ enabled: true, intervalMs: 45 * 60 * 1000 });
  return null;
}

// Retries queued writes on reconnect, resume and login
function OutboxAutoSyncActivator() {
  useOutboxAutoSync();
  return null;
}

// Runs inside the Router so it can drive react-router navigation
function AndroidBackButtonHandler() {
  useAndroidBackButton();
  return null;
}
