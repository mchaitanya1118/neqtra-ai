import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  UserCog,
  Inbox,
  Workflow,
  Target,
  CalendarClock,
  BellRing,
  Plug,
  AppWindow,
  Mail,
  KeyRound,
  Wallet,
  Settings,
  HelpCircle,
  Shield,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Building2,
  Folder,
  Check,
  Plus,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  BarChart3,
  Kanban,
  Users,
  BookOpen,
} from 'lucide-react';
import { useAuthStore } from '../store/auth';
import { api } from '../lib/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { CommandPalette } from '../components/ui/CommandPalette';
import { SetupChecklistWidget } from '../components/onboarding/SetupChecklistWidget';
import { Badge } from '../components/ui/Primitives';

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    refreshToken,
    activeOrgId,
    activeWorkspaceId,
    setActiveOrg,
    setActiveWorkspace,
    clearSession,
  } = useAuthStore();

  const isLeadsSectionActive = ['/app/leads', '/app/pipeline', '/app/contacts', '/app/meetings'].some(
    (p) => location.pathname.startsWith(p)
  );
  const isIntegrationsSectionActive = [
    '/app/integrations',
    '/app/mailboxes',
    '/app/knowledge',
    '/app/api-keys',
  ].some((p) => location.pathname.startsWith(p));

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [leadsOpen, setLeadsOpen] = useState(isLeadsSectionActive);
  const [integrationsOpen, setIntegrationsOpen] = useState(isIntegrationsSectionActive);

  useEffect(() => {
    if (isLeadsSectionActive) setLeadsOpen(true);
    if (isIntegrationsSectionActive) setIntegrationsOpen(true);
  }, [isLeadsSectionActive, isIntegrationsSectionActive]);

  const wsMenuRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);

  useRealtimeEvents();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setWsMenuOpen(false);
        setHelpOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (wsMenuRef.current && !wsMenuRef.current.contains(e.target as Node)) {
        setWsMenuOpen(false);
      }
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setHelpOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const activeOrg =
    user?.organizations.find((o) => o.id === activeOrgId) ?? user?.organizations[0];
  const activeWorkspace = activeOrg?.workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // ignore network error on logout
    }
    clearSession();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center ${
      collapsed ? 'justify-center px-0 h-9 w-9 mx-auto' : 'justify-between gap-2.5 px-3 py-2'
    } rounded-full text-[13px] transition-colors ${
      isActive
        ? 'bg-[#EFEFF2] text-[#111827] font-semibold'
        : 'text-[#1F2937] font-medium hover:bg-[#F4F5F7]'
    }`;

  const subLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
      isActive
        ? 'bg-[#EFEFF2] text-[#111827] font-semibold'
        : 'text-[#374151] font-medium hover:bg-[#F4F5F7] hover:text-[#111827]'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#FAFAFA]">
      {/* Top Workspace Switcher Header */}
      <div
        ref={wsMenuRef}
        className={`relative h-14 border-b border-[#EFEFF2] flex items-center shrink-0 ${
          collapsed ? 'justify-center px-1.5 gap-0.5' : 'justify-between px-3 gap-1'
        }`}
      >
        <button
          type="button"
          onClick={() => (collapsed ? setCollapsed(false) : setWsMenuOpen((v) => !v))}
          className={`flex items-center gap-2.5 min-w-0 px-1.5 py-1.5 rounded-lg transition-colors ${
            collapsed ? 'justify-center' : 'flex-1 hover:bg-[#F1F3F6]'
          }`}
          title={activeWorkspace?.name ?? activeOrg?.name ?? 'Neqtra AI'}
        >
          <div className="h-7 w-7 rounded-lg bg-[#111827] flex items-center justify-center text-white font-display font-bold text-xs shrink-0">
            N
          </div>
          {!collapsed && (
            <>
              <span className="font-display font-semibold text-sm tracking-tight text-[#111827] truncate flex-1 text-left">
                {activeWorkspace ? activeWorkspace.name : 'Master View (All)'}
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 text-[#6B7280] shrink-0" />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setWsMenuOpen(false);
            setCollapsed((c) => !c);
          }}
          className="hidden lg:flex h-7 w-7 items-center justify-center text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F1F3F6] rounded-md shrink-0 transition-colors"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        {/* Workspace Dropdown Popover */}
        {wsMenuOpen && !collapsed && (
          <div className="absolute left-3 top-[52px] w-[236px] z-50 rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_12px_32px_rgba(16,24,40,0.12)] py-2">
            {/* Master View (All) */}
            <button
              type="button"
              onClick={() => {
                setActiveWorkspace(null);
                setWsMenuOpen(false);
              }}
              className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-medium text-[#111827] hover:bg-[#F8F9FB] transition-colors"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Building2 className="h-4 w-4 text-[#6B7280] shrink-0" />
                Master View (All)
              </span>
              {!activeWorkspaceId && <Check className="h-3.5 w-3.5 text-[#111827] shrink-0" />}
            </button>

            <div className="my-1.5 border-t border-[#F1F3F6]" />

            <p className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Workspaces
            </p>

            <div className="max-h-48 overflow-y-auto">
              {(activeOrg?.workspaces ?? []).map((ws, idx) => {
                const selected = activeWorkspaceId === ws.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setActiveWorkspace(ws.id);
                      setWsMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-medium text-[#111827] hover:bg-[#F8F9FB] transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Folder className="h-4 w-4 text-[#6B7280] shrink-0" />
                      <span className="truncate">{ws.name}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {idx === 0 && (
                        <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAFB] px-2 py-0.5 text-[10px] font-medium text-[#374151]">
                          Default
                        </span>
                      )}
                      {selected && <Check className="h-3.5 w-3.5 text-[#111827]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="my-1.5 border-t border-[#F1F3F6]" />

            <button
              type="button"
              onClick={() => {
                setWsMenuOpen(false);
                setMobileMenuOpen(false);
                navigate('/app/settings');
              }}
              className="w-full px-3.5 py-2 flex items-center gap-2.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FB] transition-colors"
            >
              <Plus className="h-4 w-4" />
              Create Workspace
            </button>
          </div>
        )}
      </div>

      {/* Main Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1">
        {/* Setup Checklist Card */}
        {!collapsed && (
          <div className="mb-3">
            <SetupChecklistWidget onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Primary Items */}
        <NavLink
          to="/app"
          end
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Dashboard' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <LayoutGrid className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Dashboard</span>}
          </span>
        </NavLink>

        <NavLink
          to="/app/agents"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'All inbox agents' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <UserCog className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">All inbox agents</span>}
          </span>
        </NavLink>

        <NavLink
          to="/app/inbox"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Unified Inbox' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Inbox className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Unified Inbox</span>}
          </span>
        </NavLink>

        <NavLink
          to="/app/automations"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Workflows' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Workflow className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Workflows</span>}
          </span>
          {!collapsed && (
            <span className="rounded-full bg-[#111827] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase shrink-0">
              NEW
            </span>
          )}
        </NavLink>

        {/* Leads Expandable Group */}
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => {
              if (collapsed) {
                navigate('/app/leads');
              } else {
                setLeadsOpen((v) => !v);
              }
            }}
            className={`flex items-center ${
              collapsed ? 'justify-center px-0 h-9 w-9 mx-auto' : 'w-full justify-between gap-2.5 px-3 py-2'
            } rounded-full text-[13px] font-medium transition-colors ${
              isLeadsSectionActive && !leadsOpen
                ? 'bg-[#EFEFF2] text-[#111827] font-semibold'
                : 'text-[#1F2937] hover:bg-[#F4F5F7]'
            }`}
            title={collapsed ? 'Leads' : undefined}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Target className="h-4 w-4 text-[#374151] shrink-0" />
              {!collapsed && <span className="truncate">Leads</span>}
            </span>
            {!collapsed &&
              (leadsOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#6B7280]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#6B7280]" />
              ))}
          </button>

          {!collapsed && leadsOpen && (
            <div className="ml-5 mt-1 pl-3 border-l border-[#E5E7EB] space-y-0.5">
              <NavLink
                to="/app/leads"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Target className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  All leads
                </span>
              </NavLink>
              <NavLink
                to="/app/pipeline"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Kanban className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Pipeline
                </span>
              </NavLink>
              <NavLink
                to="/app/contacts"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Users className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Contacts
                </span>
              </NavLink>
              <NavLink
                to="/app/automations"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <CalendarClock className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Follow-ups
                </span>
              </NavLink>
              <NavLink
                to="/app/meetings"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <BellRing className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Meeting reminders
                </span>
              </NavLink>
            </div>
          )}
        </div>

        {/* Integrations Expandable Group */}
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => {
              if (collapsed) {
                navigate('/app/integrations');
              } else {
                setIntegrationsOpen((v) => !v);
              }
            }}
            className={`flex items-center ${
              collapsed ? 'justify-center px-0 h-9 w-9 mx-auto' : 'w-full justify-between gap-2.5 px-3 py-2'
            } rounded-full text-[13px] font-medium transition-colors ${
              isIntegrationsSectionActive && !integrationsOpen
                ? 'bg-[#EFEFF2] text-[#111827] font-semibold'
                : 'text-[#1F2937] hover:bg-[#F4F5F7]'
            }`}
            title={collapsed ? 'Integrations' : undefined}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Plug className="h-4 w-4 text-[#374151] shrink-0" />
              {!collapsed && <span className="truncate">Integrations</span>}
            </span>
            {!collapsed &&
              (integrationsOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#6B7280]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#6B7280]" />
              ))}
          </button>

          {!collapsed && integrationsOpen && (
            <div className="ml-5 mt-1 pl-3 border-l border-[#E5E7EB] space-y-0.5">
              <NavLink
                to="/app/integrations"
                end
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <AppWindow className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Apps
                </span>
              </NavLink>
              <NavLink
                to="/app/mailboxes"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Mail className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Mailboxes
                </span>
              </NavLink>
              <NavLink
                to="/app/knowledge"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <BookOpen className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  Knowledge Base
                </span>
              </NavLink>
              <NavLink
                to="/app/api-keys"
                onClick={() => setMobileMenuOpen(false)}
                className={subLinkClass}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <KeyRound className="h-3.5 w-3.5 text-[#4B5563] shrink-0" />
                  MCP &amp; API
                </span>
                <span className="rounded-full bg-[#111827] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase shrink-0">
                  NEW
                </span>
              </NavLink>
            </div>
          )}
        </div>

        {/* Analytics & Team */}
        <NavLink
          to="/app/analytics"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Analytics' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <BarChart3 className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Analytics</span>}
          </span>
        </NavLink>

        <NavLink
          to="/app/team"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Team' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Users className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Team</span>}
          </span>
        </NavLink>

        {user?.isPlatformAdmin && (
          <NavLink
            to="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className={navLinkClass}
            title={collapsed ? 'Super Admin' : undefined}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Shield className="h-4 w-4 text-[#374151] shrink-0" />
              {!collapsed && <span className="truncate">Super Admin</span>}
            </span>
          </NavLink>
        )}
      </nav>

      {/* Bottom Footer Section */}
      <div className="border-t border-[#EFEFF2] px-3 py-2.5 space-y-0.5 shrink-0">
        <NavLink
          to="/app/billing"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Billing' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Wallet className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Billing</span>}
          </span>
        </NavLink>

        <NavLink
          to="/app/settings"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass}
          title={collapsed ? 'Settings' : undefined}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Settings className="h-4 w-4 text-[#374151] shrink-0" />
            {!collapsed && <span className="truncate">Settings</span>}
          </span>
        </NavLink>

        {/* Help Item with Popover */}
        <div ref={helpRef} className="relative">
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            className={`flex items-center ${
              collapsed ? 'justify-center px-0 h-9 w-9 mx-auto' : 'w-full justify-between gap-2.5 px-3 py-2'
            } rounded-full text-[13px] font-medium text-[#1F2937] hover:bg-[#F4F5F7] transition-colors`}
            title={collapsed ? 'Help' : undefined}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <HelpCircle className="h-4 w-4 text-[#374151] shrink-0" />
              {!collapsed && <span className="truncate">Help</span>}
            </span>
            {!collapsed && <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />}
          </button>

          {helpOpen && (
            <div className="absolute left-full bottom-0 ml-2 w-56 rounded-xl border border-[#E5E7EB] bg-white shadow-[0_12px_32px_rgba(16,24,40,0.12)] py-1.5 z-50">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  navigate('/app/setup');
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F8F9FB]"
              >
                Guided Setup Wizard
              </button>
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  setCmdOpen(true);
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F8F9FB] flex items-center justify-between"
              >
                <span>Command Search</span>
                <kbd className="font-mono text-[10px] text-[#6B7280]">⌘K</kbd>
              </button>
              <Link
                to="/contact"
                onClick={() => setHelpOpen(false)}
                className="block px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F8F9FB]"
              >
                Contact Support
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Brand Footer + Sign Out */}
      <div className="border-t border-[#EFEFF2] px-3.5 py-3 flex items-center justify-between gap-2 shrink-0">
        <Link to="/app" className="flex items-center gap-2 min-w-0">
          <div className="h-6 w-6 rounded-md bg-[#111827] flex items-center justify-center text-white font-display font-bold text-[11px] shrink-0">
            N
          </div>
          {!collapsed && (
            <span className="font-display font-bold text-sm tracking-tight text-[#111827] truncate">
              Neqtra <span className="text-[#10B981]">AI</span>
            </span>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col sticky top-0 h-screen bg-[#FAFAFA] border-r border-[#E5E7EB] shrink-0 transition-all duration-200 z-30 ${
          collapsed ? 'w-[64px]' : 'w-60'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#FAFAFA] border-r border-[#E5E7EB] h-full shadow-elevated relative">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 p-1 text-[#6B7280] z-10"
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
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              {user && user.organizations.length > 1 && (
                <select
                  aria-label="Select organization"
                  value={activeOrgId ?? ''}
                  onChange={(e) => setActiveOrg(e.target.value)}
                  className="text-xs font-semibold text-[#111827] bg-[#F8F9FB] border border-[#E5E7EB] rounded-md px-2 py-1.5 focus:outline-none focus:border-[#2563EB] max-w-[160px] truncate"
                >
                  {user.organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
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

        <main
          className={
            location.pathname.startsWith('/app/inbox')
              ? 'flex-1 w-full overflow-hidden'
              : 'flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto'
          }
        >
          <Outlet />
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
