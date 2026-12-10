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
import { ModuleStagePage } from './pages/app/ModuleStagePage';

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
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="inbox"
            element={
              <ModuleStagePage
                title="Unified Inbox"
                stage="Stage 2"
                description="Real-time multi-channel sales inbox with SSE updates and AI approval workflow."
              />
            }
          />
          <Route
            path="leads"
            element={
              <ModuleStagePage
                title="Leads CRM"
                stage="Stage 2"
                description="Contact management, CSV import/export, duplicate detection, and scoring."
              />
            }
          />
          <Route
            path="pipeline"
            element={
              <ModuleStagePage
                title="Sales Pipeline"
                stage="Stage 2"
                description="Customizable 8-stage Kanban pipeline from New to Won/Lost."
              />
            }
          />
          <Route
            path="team"
            element={
              <ModuleStagePage
                title="Team Management"
                stage="Stage 2"
                description="Invite sales managers, reps, and viewers with granular RBAC policies."
              />
            }
          />
          <Route
            path="agents"
            element={
              <ModuleStagePage
                title="AI Agents & Playground"
                stage="Stage 3"
                description="Build, simulate, and deploy specialized sales agents across 3 execution modes."
              />
            }
          />
          <Route
            path="knowledge"
            element={
              <ModuleStagePage
                title="Knowledge Base (RAG)"
                stage="Stage 3"
                description="Tenant-isolated document ingestion, chunking, embeddings, and retrieval testing."
              />
            }
          />
          <Route
            path="integrations"
            element={
              <ModuleStagePage
                title="Integrations"
                stage="Stage 4"
                description="Encrypted OAuth and API adapters for email, calendars, CRMs, and messaging."
              />
            }
          />
          <Route
            path="meetings"
            element={
              <ModuleStagePage
                title="Meetings & Calendar"
                stage="Stage 4"
                description="Availability checking and provider-confirmed meeting booking."
              />
            }
          />
          <Route
            path="automations"
            element={
              <ModuleStagePage
                title="Follow-ups & Workflow Builder"
                stage="Stage 5"
                description="Visual workflow automation engine with optional n8n connector."
              />
            }
          />
          <Route
            path="analytics"
            element={
              <ModuleStagePage
                title="Analytics & Reporting"
                stage="Stage 5"
                description="Channel, agent, team, and AI cost analytics with CSV export."
              />
            }
          />
          <Route
            path="notifications"
            element={
              <ModuleStagePage
                title="Notifications"
                stage="Stage 5"
                description="In-app, email, and Slack alert preferences."
              />
            }
          />
          <Route
            path="billing"
            element={
              <ModuleStagePage
                title="Billing & Subscription"
                stage="Stage 6"
                description="Stripe and Razorpay subscription management, credits, and invoices."
              />
            }
          />
          <Route
            path="api-keys"
            element={
              <ModuleStagePage
                title="API Keys"
                stage="Stage 6"
                description="Scoped organization and workspace API keys."
              />
            }
          />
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
          <Route
            index
            element={
              <ModuleStagePage
                title="Platform Super Admin"
                stage="Stage 6"
                description="Global tenant management, MRR, AI provider controls, and feature flags."
              />
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </>
  );
}
