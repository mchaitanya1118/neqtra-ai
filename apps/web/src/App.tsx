import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import { ToastContainer } from './components/ui/ToastContainer';
import { PublicLayout } from './layouts/PublicLayout';
import { AppShell } from './layouts/AppShell';
import { HomePage } from './pages/public/HomePage';
import {
  AgentsPublicPage,
  ContactPage,
  FeaturesPage,
  IntegrationsPublicPage,
  LegalPage,
  PricingPage,
} from './pages/public/MarketingPages';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { OverviewPage } from './pages/app/OverviewPage';
import { SettingsPage } from './pages/app/SettingsPage';
import { InboxPage } from './pages/app/InboxPage';
import { ContactsPage } from './pages/app/ContactsPage';
import { LeadsPage } from './pages/app/LeadsPage';
import { LeadDetailsPage } from './pages/app/LeadDetailsPage';
import { PipelinePage } from './pages/app/PipelinePage';
import { TeamPage } from './pages/app/TeamPage';
import { AgentsPage } from './pages/app/AgentsPage';
import { AgentSetupPage } from './pages/app/AgentSetupPage';
import { KnowledgePage } from './pages/app/KnowledgePage';
import { IntegrationsHubPage } from './pages/app/IntegrationsHubPage';
import { MailboxesPage } from './pages/app/MailboxesPage';
import { MeetingsPage } from './pages/app/MeetingsPage';
import { AutomationPage } from './pages/app/AutomationPage';
import { NotificationsPage } from './pages/app/NotificationsPage';
import { AnalyticsPage } from './pages/app/AnalyticsPage';
import { BillingPage } from './pages/app/BillingPage';
import { ApiKeysPage } from './pages/app/ApiKeysPage';
import { SetupWizardPage } from './pages/app/SetupWizardPage';
import { SuperAdminPage } from './pages/admin/SuperAdminPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!user?.isPlatformAdmin) {
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <>
      <Routes>
        {/* Public Marketing & Auth Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/ai-agents" element={<AgentsPublicPage />} />
          <Route path="/integrations" element={<IntegrationsPublicPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<LegalPage type="privacy" />} />
          <Route path="/terms" element={<LegalPage type="terms" />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Full-Page Inbox Agent Setup Wizard */}
        <Route
          path="/app/agents/new"
          element={
            <ProtectedRoute>
              <AgentSetupPage />
            </ProtectedRoute>
          }
        />

        {/* Authenticated Multi-Tenant SaaS Application */}
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="setup" element={<SetupWizardPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="leads" element={<LeadsPage />} />
          <Route path="leads/:id" element={<LeadDetailsPage />} />
          <Route path="pipeline" element={<PipelinePage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="agents" element={<AgentsPage />} />
          <Route path="knowledge" element={<KnowledgePage />} />
          <Route path="integrations" element={<IntegrationsHubPage />} />
          <Route path="mailboxes" element={<MailboxesPage />} />
          <Route path="meetings" element={<MeetingsPage />} />
          <Route path="automations" element={<AutomationPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="api-keys" element={<ApiKeysPage />} />
        </Route>

        {/* Platform Super Admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminRoute>
                <AppShell />
              </AdminRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<SuperAdminPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </>
  );
}
