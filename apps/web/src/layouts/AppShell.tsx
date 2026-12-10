import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Inbox,
  Users,
  Kanban,
  Bot,
  Workflow,
  BookOpen,
  Calendar,
  BarChart3,
  Plug,
  Bell,
  Settings,
  CreditCard,
  KeyRound,
  Shield,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut,
  Building2,
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '../store/auth';
import { api } from '../lib/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { CommandPalette } from '../components/ui/CommandPalette';
import { Badge } from '../components/ui/Primitives';

const NAV_SECTIONS = [
  {
    label: 'Core',
    items: [
      { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/app/inbox', label: 'Unified Inbox', icon: Inbox },
      { to: '/app/contacts', label: 'Contacts', icon: Users },
      { to: '/app/leads', label: 'Leads CRM', icon: Users },
      { to: '/app/pipeline', label: 'Pipeline', icon: Kanban },
    ],
  },
  {
    label: 'AI & Automation',
    items: [
      { to: '/app/agents', label: 'AI Agents', icon: Bot },
      { to: '/app/automations', label: 'Automations', icon: Workflow },
      { to: '/app/knowledge', label: 'Knowledge Base', icon: BookOpen },
      { to: '/app/meetings', label: 'Meetings', icon: Calendar },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/app/integrations', label: 'Integrations', icon: Plug },
      { to: '/app/team', label: 'Team', icon: Users },
      { to: '/app/billing', label: 'Billing', icon: CreditCard },
      { to: '/app/api-keys', label: 'API Keys', icon: KeyRound },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppShell() {
  const navigate = useNavigate();
  const {
    user,
    refreshToken,
    activeOrgId,
    activeWorkspaceId,
    setActiveOrg,
    setActiveWorkspace,
    clearSession,
  } = useAuthStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useRealtimeEvents();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeOrg =
    user?.organizations.find((o) => o.id === activeOrgId) ?? user?.organizations[0];

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // ignore network error on logout
    }
    clearSession();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
        <Link to="/app" className="flex items-center gap-2.5 min-w-0">
          <div className="h-7 w-7 rounded-lg bg-[#111827] flex items-center justify-center text-white font-display font-bold text-xs shrink-0">
            N
          </div>
          {!collapsed && (
            <span className="font-display font-bold text-sm tracking-tight text-[#111827] truncate">
              Neqtra AI
            </span>
          )}
        </Link>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex text-[#6B7280] hover:text-[#111827] p-1 rounded"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#111827] text-white'
                          : 'text-[#4B5563] hover:bg-[#F1F3F6] hover:text-[#111827]'
                      }`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {user?.isPlatformAdmin && (
          <div>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Platform
              </p>
            )}
            <NavLink
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#111827] text-white'
                    : 'text-[#4B5563] hover:bg-[#F1F3F6] hover:text-[#111827]'
                }`
              }
            >
              <Shield className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Super Admin</span>}
            </NavLink>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-[#E5E7EB]">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-[#E5E7EB] shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-white border-r border-[#E5E7EB] h-full shadow-elevated relative">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 p-1 text-[#6B7280]"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
          <div className="flex-1 bg-[#111827]/30" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Bar */}
        <header className="h-14 bg-white border-b border-[#E5E7EB] px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-[#4B5563] hover:bg-[#F1F3F6]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Organization & Workspace Selector */}
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-4 w-4 text-[#6B7280] shrink-0 hidden sm:block" />
              <select
                aria-label="Select organization"
                value={activeOrgId ?? ''}
                onChange={(e) => setActiveOrg(e.target.value)}
                className="text-xs font-semibold text-[#111827] bg-[#F8F9FB] border border-[#E5E7EB] rounded-md px-2 py-1.5 focus:outline-none focus:border-[#2563EB] max-w-[160px] truncate"
              >
                {user?.organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>

              {activeOrg && activeOrg.workspaces.length > 0 && (
                <select
                  aria-label="Select workspace"
                  value={activeWorkspaceId ?? ''}
                  onChange={(e) => setActiveWorkspace(e.target.value)}
                  className="text-xs font-medium text-[#4B5563] bg-white border border-[#E5E7EB] rounded-md px-2 py-1.5 focus:outline-none focus:border-[#2563EB] max-w-[160px] truncate"
                >
                  {activeOrg.workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
              )}

              {activeOrg && (
                <Badge variant="neutral" className="hidden md:inline-flex">
                  {activeOrg.role.replace('_', ' ')}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden sm:flex items-center gap-2 h-8 px-3 rounded-lg bg-[#F8F9FB] border border-[#E5E7EB] text-xs text-[#6B7280] hover:border-[#D1D5DB] transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search...</span>
              <kbd className="ml-2 font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-[#E5E7EB]">
                ⌘K
              </kbd>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="h-8 w-8 rounded-lg border border-[#E5E7EB] bg-white flex items-center justify-center text-[#4B5563] hover:bg-[#F8F9FB]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E7EB] rounded-xl shadow-elevated p-4 z-40">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#111827]">Notifications</span>
                    <Link
                      to="/app/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-[#2563EB] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <p className="text-xs text-[#6B7280] py-4 text-center">
                    No unread notifications in this workspace.
                  </p>
                </div>
              )}
            </div>

            <Link
              to="/app/settings"
              className="flex items-center gap-2 pl-2 border-l border-[#E5E7EB]"
            >
              <div className="h-7 w-7 rounded-full bg-[#111827] text-white text-xs font-semibold flex items-center justify-center">
                {user?.fullName?.charAt(0).toUpperCase() ?? 'U'}
              </div>
              <span className="hidden md:inline text-xs font-medium text-[#111827] max-w-[120px] truncate">
                {user?.fullName}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
